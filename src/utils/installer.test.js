import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  readFileSync,
  readlinkSync,
  lstatSync,
  statSync,
} from 'node:fs'
import { mkdir, rm, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

let tempDir, sharedProjectDir, installerModule, resolvedSkill, origHome

function assertPrivateFile(path) {
  if (process.platform === 'win32') return
  assert.equal(statSync(path).mode & 0o777, 0o600)
}

before(async () => {
  // HOME and the project cwd must not be the same directory.
  // `installSkill` runs its targets concurrently, and when HOME === cwd both
  // the `agents` target and the `project` target resolve to the same
  // `<dir>/.agents/skills` slug dir — so one target's `rm -rf` raced the
  // other's file writes. The loser was then dropped from the result array
  // entirely, and this test failed intermittently on Node 26 / ubuntu-latest.
  tempDir = mkdtempSync(join(tmpdir(), 'rolecraft-install-test-'))
  sharedProjectDir = mkdtempSync(join(tmpdir(), 'rolecraft-install-proj-'))
  origHome = process.env.HOME
  process.env.HOME = tempDir

  const sourceDir = join(tempDir, 'source-skill')
  mkdirSync(sourceDir, { recursive: true })
  writeFileSync(
    join(sourceDir, 'SKILL.md'),
    '# slug: test/my-skill\nname: my-skill\n# owner: test\nContent',
  )
  writeFileSync(join(sourceDir, 'helper.js'), 'module.exports = {}\n')

  await mkdir(join(tempDir, '.agents'), { recursive: true })

  resolvedSkill = {
    slug: 'test/my-skill',
    name: 'my-skill',
    owner: 'test',
    content: '# slug: test/my-skill\nname: my-skill\nContent',
    files: ['SKILL.md', 'helper.js'],
    skillDir: sourceDir,
    sourcePath: sourceDir,
    sourceType: 'local',
  }

  installerModule = await import('./installer.js')
})

after(async () => {
  await rm(tempDir, { recursive: true, force: true })
  await rm(sharedProjectDir, { recursive: true, force: true })
  await rm(join(process.cwd(), '.github', 'skills'), {
    recursive: true,
    force: true,
  })
  process.env.HOME = origHome
})

describe('installer', () => {
  it('installs skill to agents directory (global)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'agents',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'agents')

    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
    assert.ok(existsSync(join(skillDir, 'helper.js')))

    const lock = JSON.parse(
      readFileSync(join(tempDir, '.agents', '.skill-lock.json'), 'utf-8'),
    )
    assert.ok(lock.skills['test/my-skill'])
  })

  it('installs skill to claude directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'claude',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'claude')

    const skillDir = join(tempDir, '.claude', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to cursor directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'cursor',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'cursor')

    const skillDir = join(tempDir, '.cursor', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to windsurf directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'windsurf',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'windsurf')

    const skillDir = join(
      tempDir,
      '.codeium',
      'windsurf',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to codex directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['codex'])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'codex')

    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to copilot project directory (.github/skills/)', async () => {
    // copilot is projectScoped, so both the skill and its lock entry resolve
    // through cwd. Passed explicitly: reassigning process.cwd would be visible
    // to anything else running in the same process.
    const results = await installerModule.installSkill(
      resolvedSkill,
      ['copilot'],
      'copy',
      tempDir,
    )

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'copilot')

    const skillDir = join(tempDir, '.github', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to aider directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['aider'])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'aider')

    const skillDir = join(tempDir, '.aider', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to cline directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['cline'])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'cline')

    const skillDir = join(tempDir, '.cline', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to devin directory', async () => {
    const results = await installerModule.installSkill(
      resolvedSkill,
      ['devin'],
      'copy',
      tempDir,
    )

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'devin')

    const skillDir = join(tempDir, '.devin', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to gemini directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'gemini',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'gemini')

    const skillDir = join(tempDir, '.gemini', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to cody directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['cody'])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'cody')

    const skillDir = join(tempDir, '.cody', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to continue directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'continue',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'continue')

    const skillDir = join(tempDir, '.continue', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to warp directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['warp'])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'warp')

    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to codeium directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'codeium',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'codeium')

    const skillDir = join(
      tempDir,
      '.codeium',
      'windsurf',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to fabric directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'fabric',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'fabric')

    const skillDir = join(tempDir, '.fabric', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to goose directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['goose'])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'goose')

    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to tabnine directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'tabnine',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'tabnine')

    const skillDir = join(
      tempDir,
      '.tabnine',
      'agent',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to supermaven directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'supermaven',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'supermaven')

    const skillDir = join(tempDir, '.supermaven', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to pr-pilot directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'pr-pilot',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'pr-pilot')

    const skillDir = join(tempDir, '.pr-pilot', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to loom directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['loom'])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'loom')

    const skillDir = join(tempDir, '.loom', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to command-code directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'command-code',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'command-code')
    const skillDir = join(
      process.env.HOME,
      '.commandcode',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to cortex directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'cortex',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'cortex')
    const skillDir = join(
      process.env.HOME,
      '.snowflake',
      'cortex',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to mistral-vibe directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'mistral-vibe',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'mistral-vibe')
    const skillDir = join(process.env.HOME, '.vibe', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to qwen-code directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'qwen-code',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'qwen-code')
    const skillDir = join(process.env.HOME, '.qwen', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to openclaw directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'openclaw',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'openclaw')
    const skillDir = join(
      process.env.HOME,
      '.openclaw',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to codebuddy directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'codebuddy',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'codebuddy')
    const skillDir = join(
      process.env.HOME,
      '.codebuddy',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to mux directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['mux'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'mux')
    const skillDir = join(process.env.HOME, '.mux', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to pi directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['pi'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'pi')
    const skillDir = join(
      process.env.HOME,
      '.pi',
      'agent',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to omp directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['omp'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'omp')
    const skillDir = join(
      process.env.HOME,
      '.omp',
      'agent',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to autohand-code directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'autohand-code',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'autohand-code')
    const skillDir = join(
      process.env.HOME,
      '.autohand',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs standalone Rovo CLI skills without writing to Rovo Dev', async () => {
    const skill = { ...resolvedSkill, slug: 'test/standalone' }
    const results = await installerModule.installSkill(skill, ['rovo-cli'])
    assert.deepEqual(
      results.map((result) => result.target),
      ['rovo-cli'],
    )
    const path = (dir) =>
      join(process.env.HOME, dir, 'skills', 'test-standalone', 'SKILL.md')
    assert.ok(existsSync(path('.rovo')))
    assert.ok(!existsSync(path('.rovodev')))
  })

  it('installs skill to rovo directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['rovo'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'rovo')
    const skillDir = join(
      process.env.HOME,
      '.rovodev',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to firebender directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'firebender',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'firebender')
    const skillDir = join(
      process.env.HOME,
      '.firebender',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to bob directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['bob'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'bob')
    const skillDir = join(process.env.HOME, '.bob', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })
  it('installs skill to aider-desk directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'aider-desk',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'aider-desk')

    const skillDir = join(
      process.env.HOME,
      '.aider-desk',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to roo directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['roo'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'roo')
    const skillDir = join(process.env.HOME, '.roo', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to trae directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['trae'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'trae')
    const skillDir = join(process.env.HOME, '.trae', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to hermes directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'hermes',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'hermes')
    const skillDir = join(
      process.env.HOME,
      '.hermes',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to kiro directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['kiro'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'kiro')
    const skillDir = join(process.env.HOME, '.kiro', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to augment directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'augment',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'augment')
    const skillDir = join(
      process.env.HOME,
      '.augment',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to kilo directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['kilo'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'kilo')
    const skillDir = join(process.env.HOME, '.kilo', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to openhands directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'openhands',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'openhands')
    const skillDir = join(
      process.env.HOME,
      '.agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to junie directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['junie'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'junie')
    const skillDir = join(process.env.HOME, '.junie', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to factory directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'factory',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'factory')
    const skillDir = join(
      process.env.HOME,
      '.factory',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })
  it('installs skill to project directory', async () => {
    const results = await installerModule.installSkill(
      resolvedSkill,
      ['project'],
      'copy',
      tempDir,
    )

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'project')

    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs to multiple targets', async () => {
    // `project` resolves its lockfile through cwd. Passed explicitly so the
    // fixture never lands in the repo's own .agents/.skill-lock.json, which
    // would make every later `rolecraft ci` in this checkout report it as a
    // broken skill. `sharedProjectDir` is deliberately not HOME, so this target
    // and the `agents` target do not write to the same directory.
    const results = await installerModule.installSkill(
      resolvedSkill,
      ['agents', 'project'],
      'copy',
      sharedProjectDir,
    )
    assert.equal(results.length, 2)
    assert.equal(
      results.filter((r) => r && r.failed === true).length,
      0,
      results.map((r) => `${r.target}: ${r.reason ?? ''}`).join('; '),
    )
  })

  // A target that throws used to vanish from the result array: the outcomes
  // are collected with `Promise.allSettled`, so one failure does not abandon
  // the others, but the loop then skipped every `rejected` one and the caller
  // got a short array and no error.
  it('reports a target that failed instead of dropping it', async () => {
    // A file whose path is a prefix of another's: `helper` is written as a
    // file, then creating the directory for `helper/nested` fails with EEXIST.
    // That throw happens inside the target, after the pre-flight lockfile
    // read, so it is exactly the outcome that used to disappear.
    const clashingSkill = {
      name: 'prefix-clash',
      slug: 'test/prefix-clash',
      sourcePath: 'test/prefix-clash',
      files: ['helper', 'helper/nested'],
      fileContents: { helper: 'x', 'helper/nested': 'y' },
    }

    const results = await installerModule.installSkill(
      clashingSkill,
      ['agents', 'project'],
      'copy',
      sharedProjectDir,
    )

    assert.equal(
      results.length,
      2,
      `a target was dropped: ${JSON.stringify(results)}`,
    )

    // Both targets hit the same clash, so both must report it rather than one
    // of them vanishing from the array.
    for (const r of results) {
      assert.equal(r.failed, true, `${r.target} was reported as a success`)
      assert.ok(r.reason, `${r.target} failed with no reason`)
      assert.match(r.reason, /EEXIST/)
    }
  })

  // #332: `--devin` is not the string 'project', but its directory is inside
  // the project, so its entry belongs in the project lockfile.
  it('records a project-scoped agent install in the project lockfile', async () => {
    const projectDir = mkdtempSync(join(tmpdir(), 'rolecraft-devin-'))
    try {
      mkdirSync(join(projectDir, '.agents'), { recursive: true })

      const results = await installerModule.installSkill(
        { ...resolvedSkill, slug: 'devin/only', sourcePath: 'devin/only' },
        ['devin'],
        'copy',
        projectDir,
      )

      assert.equal(results.length, 1)
      assert.ok(
        existsSync(
          join(projectDir, '.devin', 'skills', 'devin-only', 'SKILL.md'),
        ),
      )

      const projectLock = JSON.parse(
        readFileSync(join(projectDir, '.agents', '.skill-lock.json'), 'utf-8'),
      )
      assert.ok(projectLock.skills['devin/only'])
      assert.equal(projectLock.skills['devin/only'].agents[0], 'devin')

      const globalLock = JSON.parse(
        readFileSync(join(tempDir, '.agents', '.skill-lock.json'), 'utf-8'),
      )
      assert.equal(globalLock.skills['devin-only'], undefined)
    } finally {
      await rm(projectDir, { recursive: true, force: true })
    }
  })

  // #346: replit's directory is `<cwd>/.agents/skills`, the same one `project`
  // means. One directory, one install, one lock entry.
  it('installs once when a project agent shares the project directory', async () => {
    const projectDir = mkdtempSync(join(tmpdir(), 'rolecraft-replit-'))
    try {
      mkdirSync(join(projectDir, '.agents'), { recursive: true })

      const results = await installerModule.installSkill(
        { ...resolvedSkill, slug: 'replit/only', sourcePath: 'replit/only' },
        ['replit', 'project'],
        'copy',
        projectDir,
      )

      assert.equal(results.length, 2)
      assert.equal(
        results[0].path,
        results[1].path,
        'both targets resolve to one directory',
      )

      const projectLock = JSON.parse(
        readFileSync(join(projectDir, '.agents', '.skill-lock.json'), 'utf-8'),
      )
      assert.ok(projectLock.skills['replit/only'])
    } finally {
      await rm(projectDir, { recursive: true, force: true })
    }
  })

  it('allows normalized slug collisions for disjoint agent directories', async () => {
    const collidingSkill = {
      ...resolvedSkill,
      slug: 'collision/skill',
      sourcePath: 'collision/source',
    }

    writeFileSync(
      join(tempDir, '.agents', '.skill-lock.json'),
      JSON.stringify({
        version: 3,
        skills: {
          'collision-skill': {
            slug: 'collision-skill',
            agents: ['claude-code'],
            source: 'collision/source',
            sourceType: 'local',
            installedAt: new Date().toISOString(),
          },
        },
        dismissed: {},
        lastSelectedAgents: [],
      }),
    )

    const results = await installerModule.installSkill(collidingSkill, [
      'cursor',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'cursor')
    assert.ok(existsSync(join(tempDir, '.cursor', 'skills', 'collision-skill')))
  })

  it('rejects normalized slug collisions for overlapping agent directories', async () => {
    const collidingSkill = {
      ...resolvedSkill,
      slug: 'overlap/skill',
      sourcePath: 'overlap/source',
    }

    writeFileSync(
      join(tempDir, '.agents', '.skill-lock.json'),
      JSON.stringify({
        version: 3,
        skills: {
          'overlap-skill': {
            slug: 'overlap-skill',
            agents: ['cursor'],
            source: 'overlap/source',
            sourceType: 'local',
            installedAt: new Date().toISOString(),
          },
        },
        dismissed: {},
        lastSelectedAgents: [],
      }),
    )

    await assert.rejects(
      () => installerModule.installSkill(collidingSkill, ['cursor']),
      (err) => err.userCode === 'SLUG_COLLISION',
    )
  })

  it('rejects normalized slug collisions for agent aliases sharing a directory', async () => {
    const collidingSkill = {
      ...resolvedSkill,
      slug: 'alias/skill',
      sourcePath: 'alias/source',
    }

    writeFileSync(
      join(tempDir, '.agents', '.skill-lock.json'),
      JSON.stringify({
        version: 3,
        skills: {
          'alias-skill': {
            slug: 'alias-skill',
            agents: ['zed'],
            source: 'alias/source',
            sourceType: 'local',
            installedAt: new Date().toISOString(),
          },
        },
        dismissed: {},
        lastSelectedAgents: [],
      }),
    )

    await assert.rejects(
      () => installerModule.installSkill(collidingSkill, ['codex']),
      (err) => err.userCode === 'SLUG_COLLISION',
    )
  })

  it('rejects normalized slug collisions when existing lock agents are missing', async () => {
    const collidingSkill = {
      ...resolvedSkill,
      slug: 'legacy/skill',
      sourcePath: 'legacy/source',
    }

    writeFileSync(
      join(tempDir, '.agents', '.skill-lock.json'),
      JSON.stringify({
        version: 3,
        skills: {
          'legacy-skill': {
            slug: 'legacy-skill',
            source: 'legacy/source',
            sourceType: 'local',
            installedAt: new Date().toISOString(),
          },
        },
        dismissed: {},
        lastSelectedAgents: [],
      }),
    )

    await assert.rejects(
      () => installerModule.installSkill(collidingSkill, ['codex']),
      (err) => err.userCode === 'SLUG_COLLISION',
    )
  })

  it('rejects normalized project slug collisions outside the home directory', async () => {
    const projectDir = mkdtempSync(join(tmpdir(), 'rolecraft-project-'))
    const collidingSkill = {
      ...resolvedSkill,
      slug: 'project/skill',
      sourcePath: 'project/source',
    }

    try {
      mkdirSync(join(projectDir, '.agents'), { recursive: true })
      writeFileSync(
        join(projectDir, '.agents', '.skill-lock.json'),
        JSON.stringify({
          version: 3,
          skills: {
            'project-skill': {
              slug: 'project-skill',
              agents: ['project'],
              source: 'project/source',
              sourceType: 'local',
              installedAt: new Date().toISOString(),
            },
          },
          dismissed: {},
          lastSelectedAgents: [],
        }),
      )

      await assert.rejects(
        () =>
          installerModule.installSkill(
            collidingSkill,
            ['project'],
            'copy',
            projectDir,
          ),
        (err) => err.userCode === 'SLUG_COLLISION',
      )
    } finally {
      await rm(projectDir, { recursive: true, force: true })
    }
  })

  it('rejects normalized slug collisions against the global lockfile', async () => {
    const collidingSkill = {
      ...resolvedSkill,
      slug: 'global/skill',
      sourcePath: 'global/source',
    }

    writeFileSync(
      join(tempDir, '.agents', '.skill-lock.json'),
      JSON.stringify({
        version: 3,
        skills: {
          'global-skill': {
            slug: 'global-skill',
            agents: ['agents'],
            source: 'global/source',
            sourceType: 'local',
            installedAt: new Date().toISOString(),
          },
        },
        dismissed: {},
        lastSelectedAgents: [],
      }),
    )

    await assert.rejects(
      () => installerModule.installSkill(collidingSkill, ['agents']),
      (err) =>
        err.userCode === 'SLUG_COLLISION' &&
        err.message.includes('Cannot install "global/skill"'),
    )
  })

  it('allows the same slug from a different source in the global lockfile', async () => {
    writeFileSync(
      join(tempDir, '.agents', '.skill-lock.json'),
      JSON.stringify({
        version: 3,
        skills: {
          'test/my-skill': {
            slug: 'test/my-skill',
            agents: ['agents'],
            source: 'old/source',
            sourceType: 'local',
            installedAt: new Date().toISOString(),
          },
        },
        dismissed: {},
        lastSelectedAgents: [],
      }),
    )

    const results = await installerModule.installSkill(resolvedSkill, [
      'agents',
    ])

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'agents')
  })

  it('handles missing source files gracefully', async () => {
    const badResolved = {
      ...resolvedSkill,
      files: ['SKILL.md', 'nonexistent.js'],
    }
    const results = await installerModule.installSkill(badResolved, ['agents'])
    assert.equal(results.length, 1)
    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
    assert.ok(!existsSync(join(skillDir, 'nonexistent.js')))
  })

  // #325: nested paths arrived once the resolver started keying by relative
  // path. `installSkill` only mkdir'd `slugDir`, so `writeFile` on a nested
  // destination failed ENOENT — and the failure was swallowed by the
  // `Promise.allSettled` at the end of this function.
  it('writes nested files, creating parent directories', async () => {
    const nestedResolved = {
      ...resolvedSkill,
      skillDir: undefined,
      files: ['SKILL.md', 'scripts/run.sh', 'references/guide.md'],
      fileContents: {
        'SKILL.md': '# slug: test/nested\nname: nested-skill\nContent',
        'scripts/run.sh': 'echo hi\n',
        'references/guide.md': '# guide\n',
      },
    }

    const results = await installerModule.installSkill(nestedResolved, [
      'agents',
    ])
    assert.equal(results.length, 1)

    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.equal(
      readFileSync(join(skillDir, 'scripts', 'run.sh'), 'utf-8'),
      'echo hi\n',
    )
    assert.equal(
      readFileSync(join(skillDir, 'references', 'guide.md'), 'utf-8'),
      '# guide\n',
    )
  })

  // The result list only carries fulfilled targets, so a swallowed write failure
  // showed up as a silently missing entry rather than a reported one.
  it('reports the target instead of dropping it on a write failure', async () => {
    const results = await installerModule.installSkill(
      {
        ...resolvedSkill,
        skillDir: undefined,
        files: ['SKILL.md'],
        fileContents: { 'SKILL.md': '# slug: test/ok\nname: ok' },
      },
      ['agents'],
    )
    assert.deepEqual(
      results.map((r) => r.target),
      ['agents'],
    )
    assert.ok(
      existsSync(
        join(tempDir, '.agents', 'skills', 'test-my-skill', 'SKILL.md'),
      ),
    )
  })

  it('installs using fileContents when provided', async () => {
    const fileContentResolved = {
      ...resolvedSkill,
      skillDir: undefined,
      files: ['SKILL.md', 'data.json'],
      fileContents: {
        'SKILL.md':
          '# slug: test/filecontent\nname: filecontent-skill\nContent',
        'data.json': '{"key": "value"}',
      },
    }
    const results = await installerModule.installSkill(fileContentResolved, [
      'agents',
    ])
    assert.equal(results.length, 1)

    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
    assert.equal(
      readFileSync(join(skillDir, 'SKILL.md'), 'utf-8'),
      '# slug: test/filecontent\nname: filecontent-skill\nContent',
    )
    assert.ok(existsSync(join(skillDir, 'data.json')))
    assert.equal(
      readFileSync(join(skillDir, 'data.json'), 'utf-8'),
      '{"key": "value"}',
    )
  })

  it('installs with symlink mode', async () => {
    const sourceDir = join(tempDir, 'symlink-source')
    mkdirSync(sourceDir, { recursive: true })
    writeFileSync(
      join(sourceDir, 'SKILL.md'),
      '# slug: test/symlink\nname: symlink-skill\nContent',
    )

    const symlinkResolved = {
      ...resolvedSkill,
      slug: 'test/symlink',
      skillDir: sourceDir,
      files: ['SKILL.md'],
      fileContents: {},
    }

    const results = await installerModule.installSkill(
      symlinkResolved,
      ['agents'],
      'symlink',
    )
    assert.equal(results.length, 1)

    const skillDir = join(tempDir, '.agents', 'skills', 'test-symlink')
    assert.ok(lstatSync(skillDir).isSymbolicLink())
    const target = readlinkSync(skillDir)
    assert.ok(target.includes('symlink-source'))
  })

  it('installs skill to code-arts-doer directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'code-arts-doer',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'code-arts-doer')
    const skillDir = join(
      process.env.HOME,
      '.codeartsdoer',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to code-maker directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'code-maker',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'code-maker')
    const skillDir = join(
      process.env.HOME,
      '.codemaker',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to code-studio directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'code-studio',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'code-studio')
    const skillDir = join(
      process.env.HOME,
      '.codestudio',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to crush directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['crush'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'crush')
    const skillDir = join(process.env.HOME, '.crush', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to eve directory', async () => {
    const results = await installerModule.installSkill(
      resolvedSkill,
      ['eve'],
      'copy',
      tempDir,
    )
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'eve')
    const skillDir = join(tempDir, 'agent', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to forge directory (.forge/skills/)', async () => {
    const results = await installerModule.installSkill(
      resolvedSkill,
      ['forge'],
      'copy',
      tempDir,
    )

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'forge')
    const skillDir = join(tempDir, '.forge', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to inference-sh directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'inference-sh',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'inference-sh')
    const skillDir = join(
      process.env.HOME,
      '.inferencesh',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to jazz directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['jazz'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'jazz')
    const skillDir = join(process.env.HOME, '.jazz', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to iflow directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['iflow'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'iflow')
    const skillDir = join(process.env.HOME, '.iflow', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to kilo-code directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'kilo-code',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'kilo-code')
    const skillDir = join(
      process.env.HOME,
      '.kilocode',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to kode directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['kode'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'kode')
    const skillDir = join(process.env.HOME, '.kode', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to lingma directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'lingma',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'lingma')
    const skillDir = join(
      process.env.HOME,
      '.lingma',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to mcp-jam directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'mcp-jam',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'mcp-jam')
    const skillDir = join(
      process.env.HOME,
      '.mcpjam',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to moxby directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['moxby'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'moxby')
    const skillDir = join(process.env.HOME, '.moxby', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to ona directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['ona'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'ona')
    const skillDir = join(process.env.HOME, '.ona', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to qoder directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['qoder'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'qoder')
    const skillDir = join(process.env.HOME, '.qoder', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to reasonix directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'reasonix',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'reasonix')
    const skillDir = join(
      process.env.HOME,
      '.reasonix',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to terra-mind directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'terra-mind',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'terra-mind')
    const skillDir = join(
      process.env.HOME,
      '.terramind',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to tiny-cloud directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'tiny-cloud',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'tiny-cloud')
    const skillDir = join(
      process.env.HOME,
      '.tinycloud',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to zencoder directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'zencoder',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'zencoder')
    const skillDir = join(
      process.env.HOME,
      '.zencoder',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to zap directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['zap'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'zap')
    const skillDir = join(process.env.HOME, '.zap', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to codeep directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'codeep',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'codeep')
    const skillDir = join(
      process.env.HOME,
      '.codeep',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to kimi-code directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'kimi-code',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'kimi-code')
    const skillDir = join(
      process.env.HOME,
      '.kimi-code',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to zcode directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['zcode'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'zcode')
    const skillDir = join(process.env.HOME, '.zcode', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to astrbot directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'astrbot',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'astrbot')
    const skillDir = join(
      process.env.HOME,
      '.astrbot',
      'data',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to qoder-cn directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'qoder-cn',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'qoder-cn')
    const skillDir = join(
      process.env.HOME,
      '.qoder-cn',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to trae-cn directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'trae-cn',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'trae-cn')
    const skillDir = join(
      process.env.HOME,
      '.trae-cn',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to zenflow directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'zenflow',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'zenflow')
    const skillDir = join(
      process.env.HOME,
      '.zencoder',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to neovate directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'neovate',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'neovate')
    const skillDir = join(
      process.env.HOME,
      '.neovate',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to pochi directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['pochi'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'pochi')
    const skillDir = join(process.env.HOME, '.pochi', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to adal directory', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['adal'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'adal')
    const skillDir = join(process.env.HOME, '.adal', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to droid directory (~/.factory/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['droid'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'droid')
    const skillDir = join(
      process.env.HOME,
      '.factory',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to chatgpt directory (~/.agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'chatgpt',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'chatgpt')
    const skillDir = join(
      process.env.HOME,
      '.agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to codearts-agent directory (~/.codeartsdoer/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'codearts-agent',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'codearts-agent')
    const skillDir = join(
      process.env.HOME,
      '.codeartsdoer',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to universal directory (~/.config/agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'universal',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'universal')
    const skillDir = join(
      process.env.HOME,
      '.config',
      'agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to amp directory (~/.config/agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['amp'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'amp')
    const skillDir = join(
      process.env.HOME,
      '.config',
      'agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to antigravity directory (~/.agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'antigravity',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'antigravity')
    const skillDir = join(
      process.env.HOME,
      '.agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to antigravity-cli directory (~/.agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'antigravity-cli',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'antigravity-cli')
    const skillDir = join(
      process.env.HOME,
      '.agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to deepagents directory (~/.agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, [
      'deepagents',
    ])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'deepagents')
    const skillDir = join(
      process.env.HOME,
      '.agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to dexto directory (~/.agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['dexto'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'dexto')
    const skillDir = join(
      process.env.HOME,
      '.agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to loaf directory (~/.agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['loaf'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'loaf')
    const skillDir = join(
      process.env.HOME,
      '.agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to replit directory (./.agents/skills/)', async () => {
    const results = await installerModule.installSkill(
      resolvedSkill,
      ['replit'],
      'copy',
      tempDir,
    )

    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'replit')
    const skillDir = join(tempDir, '.agents', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to zed directory (~/.agents/skills/)', async () => {
    const results = await installerModule.installSkill(resolvedSkill, ['zed'])
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'zed')
    const skillDir = join(
      process.env.HOME,
      '.agents',
      'skills',
      'test-my-skill',
    )
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  it('installs skill to promptscript directory (./agent/skills/)', async () => {
    const results = await installerModule.installSkill(
      resolvedSkill,
      ['promptscript'],
      'copy',
      tempDir,
    )
    assert.equal(results.length, 1)
    assert.equal(results[0].target, 'promptscript')
    const skillDir = join(tempDir, 'agent', 'skills', 'test-my-skill')
    assert.ok(existsSync(join(skillDir, 'SKILL.md')))
  })

  describe('backup and restore', () => {
    const backupSlug = 'backup/test-skill'
    const testFiles = { 'SKILL.md': 'content', 'rules.json': '{}' }

    it('backupSkill creates a backup file', async () => {
      const ts = await installerModule.backupSkill(backupSlug, testFiles)
      assert.ok(ts)

      const backupDir = installerModule.getBackupDir(backupSlug)
      assert.ok(existsSync(backupDir))

      const entries = await readdir(backupDir)
      assert.equal(entries.length, 1)
      assert.ok(entries[0].endsWith('.json'))
      assertPrivateFile(join(backupDir, entries[0]))
    })

    it('listBackups returns backups newest-first', async () => {
      // Ensure the first backup gets a distinct timestamp from the
      // previous test's backup (backup filenames are ms-precision).
      await new Promise((r) => setTimeout(r, 10))
      await installerModule.backupSkill(backupSlug, { 'file1.md': 'v1' })
      // Small delay to ensure distinct timestamps
      await new Promise((r) => setTimeout(r, 10))
      await installerModule.backupSkill(backupSlug, { 'file2.md': 'v2' })
      await new Promise((r) => setTimeout(r, 10))
      await installerModule.backupSkill(backupSlug, { 'file3.md': 'v3' })

      const backups = await installerModule.listBackups(backupSlug)
      assert.equal(backups.length, 4) // 3 from this test + 1 from previous test
      // Newest first
      assert.ok(backups[0].timestamp >= backups[1].timestamp)
      assert.ok(backups[2].path.endsWith('.json'))
    })

    it('restoreSkill returns content from most recent backup', async () => {
      const restored = await installerModule.restoreSkill(backupSlug)
      assert.ok(restored)
      assert.deepEqual(restored, { 'file3.md': 'v3' })
    })

    it('removeLatestBackup removes the newest backup', async () => {
      const before = await installerModule.listBackups(backupSlug)
      const countBefore = before.length
      assert.ok(countBefore > 0)

      await installerModule.removeLatestBackup(backupSlug)

      const after = await installerModule.listBackups(backupSlug)
      assert.equal(after.length, countBefore - 1)
    })

    it('restoreSkill returns null when no backups exist', async () => {
      const result = await installerModule.restoreSkill('nonexistent-slug')
      assert.equal(result, null)
    })

    it('listBackups returns empty for unknown slug', async () => {
      const backups = await installerModule.listBackups('unknown-slug')
      assert.deepEqual(backups, [])
    })
  })

  describe('assertSafeSlug (path traversal guard)', () => {
    const safeBase = join(tempDir, 'safe-base')
    const insideBase = join(tempDir, 'safe-base', 'my-skill')
    const outsideBase = join(tempDir, 'escaped')

    it('accepts a normal kebab-case slug inside baseDir', () => {
      assert.doesNotThrow(() =>
        installerModule.assertSafeSlug('my-skill', safeBase, insideBase),
      )
    })

    it('accepts a slug with a slash that normalizes to a single segment', () => {
      assert.doesNotThrow(() =>
        installerModule.assertSafeSlug(
          'ns/my-skill',
          safeBase,
          join(safeBase, 'ns-my-skill'),
        ),
      )
    })

    for (const bad of ['..', '.', '']) {
      const label = bad === '' ? '<empty>' : bad
      it(`rejects traversal/empty slug "${label}"`, () => {
        assert.throws(
          () => installerModule.assertSafeSlug(bad, safeBase, insideBase),
          (err) => err.userCode === 'UNSAFE_SLUG',
        )
      })
    }

    it('rejects a slugDir that escapes baseDir', () => {
      assert.throws(
        () => installerModule.assertSafeSlug('foo', safeBase, outsideBase),
        (err) => err.userCode === 'UNSAFE_SLUG',
      )
    })

    it('rejects a normalized ".." slug that would resolve outside baseDir', () => {
      const escaped = join(safeBase, '..', 'evil')
      assert.throws(
        () => installerModule.assertSafeSlug('..', safeBase, escaped),
        (err) => err.userCode === 'UNSAFE_SLUG',
      )
    })
  })
})
