#!/usr/bin/env node
/**
 * Check this bundle against an installed DeepSeek Harness.
 *
 *   node scripts/check-dsh-compat.mjs [--dsh-dir <@deepseek-ai/dsh package dir>]
 *
 * Checks:
 *   1. The installed DSH version satisfies this package's `engines.dsh`, under
 *      both npm's default semver rules and DSH's own evaluator rules
 *      (`includePrerelease: true`).
 *   2. `@deepseek-ai/dsh-skill` resolves from that installation and its source
 *      still declares the provider contract this bundle implements.
 *   3. Dynamic: mount `lib/index.js` into a stand-in registry and read every
 *      skill back through `list()` + `get()`.
 *   4. The client-session contract the tab reads (`byId`, `projectionsBySession`,
 *      `refreshProjections`, `useSessions`) still exists in the installed DSH.
 *   5. Every host row and every preset plugin row validates against its
 *      installed plugin's own `Config` schema.
 *
 * Exits non-zero when any check fails, so a DSH upgrade can be re-verified
 * with one command.
 *
 * @module scripts/check-dsh-compat
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import semver from 'semver'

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
const dshVersion = JSON.parse(readFileSync(join(dshDir, 'package.json'), 'utf8')).version
const npmRange = semver.satisfies(dshVersion, pkg.engines.dsh)
const dshRange = semver.satisfies(dshVersion, pkg.engines.dsh, { includePrerelease: true })
if (!npmRange || !dshRange) {
  problems.push(`DSH ${dshVersion} does not satisfy engines.dsh ${pkg.engines.dsh} (npm semver: ${npmRange ? 'pass' : 'fail'}, DSH includePrerelease: ${dshRange ? 'pass' : 'fail'})`)
} else {
  notes.push(`DSH ${dshVersion} satisfies engines.dsh ${pkg.engines.dsh} under npm and DSH semver rules`)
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

// ---- 4. client-session contract -------------------------------------------
// The tab reads the session list through `useSessions`, then keys rows by `id`
// from `byId`, looks up child tokens in `projectionsBySession`, and calls the
// top-level `refresh` prop. A DSH release that renames or removes one of these
// would leave the tab rendering fallback titles, false "finished" states, and
// missing tokens instead of failing loudly, so check the source contract here.
const scopeDir = dirname(dshDir)
function installedSource(packageName, candidates) {
  for (const candidate of candidates) {
    const file = join(scopeDir, packageName, candidate)
    if (existsSync(file)) return readFileSync(file, 'utf8')
  }
  return ''
}
const sessionServiceSource = installedSource('dsh-api-session-controller', [
  'src/client/sessions/service.ts',
  'lib/index.js'
])
const uiSessionSource = installedSource('dsh-client-ui-session', [
  'src/client/index.ts',
  'lib/index.js'
])
if (!sessionServiceSource) problems.push('cannot read @deepseek-ai/dsh-api-session-controller client session source')
for (const marker of ['byId', 'projectionsBySession', 'refreshProjections', 'binding(']) {
  if (sessionServiceSource && !sessionServiceSource.includes(marker)) {
    problems.push(`@deepseek-ai/dsh-api-session-controller no longer exposes client marker ${marker}`)
  }
}
if (!uiSessionSource) problems.push('cannot read @deepseek-ai/dsh-client-ui-session source')
for (const marker of ['useSessions', 'sessionId']) {
  if (uiSessionSource && !uiSessionSource.includes(marker)) {
    problems.push(`@deepseek-ai/dsh-client-ui-session no longer supplies ${marker}`)
  }
}
if (sessionServiceSource && uiSessionSource) {
  notes.push('client session contract exposes byId, projectionsBySession, refreshProjections, binding, useSessions, sessionId')
}

// ---- 5. host and preset rows ------------------------------------------------
// Each mounted row's `config` is validated by that package's own Schemastery
// `Config` when the row activates. A row that omits a field the installed DSH
// requires therefore installs cleanly and only throws when the preset is
// mounted — the failure `pstack_agent` showed as "tool-fs-search: invalid
// config". Validate every host row and every nested preset plugin row here.
const { parse: parseYaml } = await import('yaml')
const { createRequire } = await import('node:module')
const { pathToFileURL } = await import('node:url')
const patchLayers = parseYaml(readFileSync(join(pkgRoot, 'cordis.patch.yml'), 'utf8'), { logLevel: 'silent' })
const hostRows = (patchLayers ?? []).flatMap((layer) => layer?.insert ?? [])
const presetRows = hostRows.filter((row) => row?.name === '@deepseek-ai/dsh-agent-preset')
if (presetRows.length === 0) problems.push('cordis.patch.yml declares no @deepseek-ai/dsh-agent-preset row')
const resolveFromDsh = createRequire(join(dshDir, 'package.json'))
let validatedRows = 0
async function validateRow(owner, plugin) {
  if (typeof plugin?.name !== 'string' || typeof plugin.id !== 'string') return
  if (plugin.name === pkg.name) return
  let entry
  try {
    entry = resolveFromDsh.resolve(plugin.name)
  } catch {
    problems.push(`${owner}/${plugin.id}: ${plugin.name} does not resolve from this DSH installation`)
    return
  }
  const module = await import(pathToFileURL(entry).href)
  if (typeof module.Config !== 'function') return
  try {
    module.Config(plugin.config ?? {})
    validatedRows += 1
  } catch (error) {
    const detail = String(error?.message ?? error).split('\n').map((line) => line.trim()).filter(Boolean)
    problems.push(`${owner}/${plugin.id} (${plugin.name}): ${detail.join(' ')}`)
  }
}
for (const row of hostRows) {
  if (typeof row?.name !== 'string' || typeof row?.id !== 'string') continue
  await validateRow('patch', row)
  if (row.name === '@deepseek-ai/dsh-agent-preset') {
    for (const plugin of row?.config?.plugins ?? []) await validateRow(row.id, plugin)
  }
}
notes.push(`validated ${validatedRows} host and preset plugin row(s) against their schemas`)

if (problems.length > 0) {
  for (const problem of problems) console.error(`FAIL ${problem}`)
  console.error(`\n${problems.length} compatibility problem(s)`)
  process.exit(1)
}
for (const note of notes) console.log(`ok ${note}`)
console.log('ok: DSH compatibility checks passed')
