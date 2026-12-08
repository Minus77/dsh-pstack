#!/usr/bin/env node
/**
 * Check this bundle against an installed DeepSeek Harness.
 *
 *   node scripts/check-dsh-compat.mjs [--dsh-dir <@deepseek-ai/dsh package dir>]
 *
 * Checks:
 *   1. The installed DSH version satisfies this package's `engines.dsh`.
 *   2. `@deepseek-ai/dsh-skill` resolves from that installation and its source
 *      still declares the provider contract this bundle implements.
 *   3. Dynamic: mount `lib/index.js` into a stand-in registry and read every
 *      skill back through `list()` + `get()`.
 *
 * Exits non-zero when any check fails, so a DSH upgrade can be re-verified
 * with one command.
 *
 * @module scripts/check-dsh-compat
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// A Desktop DSH lives inside app.asar, which plain Node cannot read. Re-exec
// under the running Electron binary in Node mode, which is ASAR-aware.
if (
  (process.env.DSH_INSTALL_DIR ?? '').includes('.asar') &&
  !process.versions.electron &&
  process.env.DSH_NODE_EXECUTABLE
) {
  const result = spawnSync(
    process.env.DSH_NODE_EXECUTABLE,
    [fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    { stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }
  )
  process.exit(result.status ?? 1)
}

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8'))
const problems = []
const notes = []

function arg(name) {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}

const dshDir = arg('dsh-dir') ?? process.env.DSH_INSTALL_DIR
if (!dshDir) {
  console.error('Set DSH_INSTALL_DIR (the @deepseek-ai/dsh package directory) or pass --dsh-dir.')
  process.exit(2)
}

// ---- 1. version range ------------------------------------------------------
/** Compare two semver-ish versions, prerelease included. */
function compare(a, b) {
  const parse = (value) => value.replace(/^v/, '').split('-')
  const [ac, ap] = parse(a)
  const [bc, bp] = parse(b)
  const an = ac.split('.').map(Number)
  const bn = bc.split('.').map(Number)
  for (let i = 0; i < 3; i += 1) {
    if ((an[i] ?? 0) !== (bn[i] ?? 0)) return (an[i] ?? 0) - (bn[i] ?? 0)
  }
  if (!ap && !bp) return 0
  if (!ap) return 1
  if (!bp) return -1
  const ax = ap.split('.')
  const bx = bp.split('.')
  for (let i = 0; i < Math.max(ax.length, bx.length); i += 1) {
    const av = ax[i]
    const bv = bx[i]
    if (av === bv) continue
    if (av === undefined) return -1
    if (bv === undefined) return 1
    const anum = /^\d+$/.test(av)
    const bnum = /^\d+$/.test(bv)
    if (anum && bnum) return Number(av) - Number(bv)
    if (anum) return -1
    if (bnum) return 1
    return av.localeCompare(bv)
  }
  return 0
}

function satisfies(version, range) {
  return range.split(/\s+/).every((part) => {
    const match = /^(>=|<=|>|<|=)?(.+)$/.exec(part)
    if (!match) return true
    const [, operator = '=', target] = match
    const delta = compare(version, target)
    if (operator === '>=') return delta >= 0
    if (operator === '<=') return delta <= 0
    if (operator === '>') return delta > 0
    if (operator === '<') return delta < 0
    return delta === 0
  })
}

const dshVersion = JSON.parse(readFileSync(join(dshDir, 'package.json'), 'utf8')).version
if (!satisfies(dshVersion, pkg.engines.dsh)) {
  problems.push(`DSH ${dshVersion} does not satisfy engines.dsh ${pkg.engines.dsh}`)
} else {
  notes.push(`DSH ${dshVersion} satisfies engines.dsh ${pkg.engines.dsh}`)
}

// ---- 2. provider contract --------------------------------------------------
const skillPkgDir = join(dshDir, '..', 'dsh-skill')
let skillSource = ''
for (const candidate of ['src/index.ts', 'lib/index.js']) {
  try {
    skillSource = readFileSync(join(skillPkgDir, candidate), 'utf8')
    if (candidate.endsWith('.js')) notes.push('checked built dsh-skill; source contract markers not available')
    break
  } catch {
    // try the next entry
  }
}
if (!skillSource) problems.push(`cannot read @deepseek-ai/dsh-skill from ${skillPkgDir}`)
for (const marker of ['registerProvider', 'interface SkillProvider', 'SkillCandidate', 'SkillDefinition']) {
  if (skillSource && !skillSource.includes(marker)) problems.push(`dsh-skill source no longer declares ${marker}`)
}

// ---- 3. dynamic mount ------------------------------------------------------
const { apply } = await import(join(pkgRoot, 'lib/index.js'))
let provider
apply({
  skills: {
    registerProvider(create) {
      provider = create({ signal: new AbortController().signal, invalidate() {} })
      return () => {}
    }
  },
  sessionProjections: { register: async () => ({ dispose: async () => {} }) }
})
if (!provider) problems.push('apply() did not register a provider')
else {
  const signal = new AbortController().signal
  const candidates = await provider.list({ cwd: pkgRoot, signal })
  const expected = Number((/--expect (\d+)/.exec(` ${process.argv.join(' ')}`) ?? [])[1] ?? 60)
  if (candidates.length !== expected) problems.push(`provider listed ${candidates.length} skills, expected ${expected}`)
  for (const candidate of candidates) {
    const definition = await provider.get(candidate, { cwd: pkgRoot, signal })
    if (!definition?.content?.trim()) problems.push(`${candidate.name}: empty body through get()`)
  }
  notes.push(`provider lists ${candidates.length} skills and loads every body`)
}

// ---- 4. preset rows --------------------------------------------------------
// Each preset mounts packages from this DSH installation, and a mounted row's
// `config` is validated by that package's own Schemastery `Config` when the row
// activates. A row that omits a field the installed DSH requires therefore
// installs cleanly and only throws when the preset is mounted — the failure
// `pstack_agent` showed as "tool-fs-search: invalid config". Validate every
// preset plugin row against its schema here instead.
const { parse: parseYaml } = await import('yaml')
const { createRequire } = await import('node:module')
const { pathToFileURL } = await import('node:url')
const patchLayers = parseYaml(readFileSync(join(pkgRoot, 'cordis.patch.yml'), 'utf8'), { logLevel: 'silent' })
const presetRows = (patchLayers ?? [])
  .flatMap((layer) => layer?.insert ?? [])
  .filter((row) => row?.name === '@deepseek-ai/dsh-agent-preset')
if (presetRows.length === 0) problems.push('cordis.patch.yml declares no @deepseek-ai/dsh-agent-preset row')
const resolveFromDsh = createRequire(join(dshDir, 'package.json'))
let validatedRows = 0
for (const preset of presetRows) {
  for (const plugin of preset?.config?.plugins ?? []) {
    if (typeof plugin?.name !== 'string' || typeof plugin.id !== 'string') continue
    let entry
    try {
      entry = resolveFromDsh.resolve(plugin.name)
    } catch {
      problems.push(`${preset.id}/${plugin.id}: ${plugin.name} does not resolve from this DSH installation`)
      continue
    }
    const module = await import(pathToFileURL(entry).href)
    if (typeof module.Config !== 'function') continue
    try {
      module.Config(plugin.config ?? {})
      validatedRows += 1
    } catch (error) {
      const detail = String(error?.message ?? error).split('\n').map((line) => line.trim()).filter(Boolean)
      problems.push(`${preset.id}/${plugin.id} (${plugin.name}): ${detail.join(' ')}`)
    }
  }
}
notes.push(`validated ${validatedRows} preset plugin row(s) against their schemas`)

if (problems.length > 0) {
  for (const problem of problems) console.error(`FAIL ${problem}`)
  console.error(`\n${problems.length} compatibility problem(s)`)
  process.exit(1)
}
for (const note of notes) console.log(`ok ${note}`)
console.log('ok: DSH compatibility checks passed')
