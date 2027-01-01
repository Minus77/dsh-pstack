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
 *   4. The client contract the tab reads (`byId`, `projectionsBySession`,
 *      `refreshProjections`, `binding`, `useSessions`, `useProjection`,
 *      `useSession`, locale, `conversation.view` slot and module loader).
 *   5. The composer-overlay layout matches the release: 0.2.2-0.3.x still
 *      honours `data-conversation-composer-overlay`; 0.4.0+ ships the
 *      flex/negative-margin View and the client selects it from the boot
 *      release.
 *   6. The Host projection, tool-subagent and spawn contracts, and every host
 *      and preset row (including the `@deepseek-ai/dsh-agent-preset` rows)
 *      validate against its installed plugin's own `Config` schema.
 *
 * Exits non-zero when any check fails, so a DSH upgrade can be re-verified
 * with one command.
 *
 * @module scripts/check-dsh-compat
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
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

const scopeDir = dirname(dshDir)
function installedSource(packageName, candidates) {
  for (const candidate of candidates) {
    const file = join(scopeDir, packageName, candidate)
    if (existsSync(file)) return readFileSync(file, 'utf8')
  }
  return ''
}
function requireSource(label, packageName, candidates, markers) {
  const source = installedSource(packageName, candidates)
  if (!source) {
    problems.push(`cannot read ${label} (${packageName}: ${candidates.join(' | ')})`)
    return ''
  }
  for (const marker of markers) {
    if (!source.includes(marker)) problems.push(`${label} no longer exposes ${JSON.stringify(marker)}`)
  }
  return source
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
// 0.4.0-alpha.2 replaced the composer-overlay opt-in with the flex View layout.
const modernClient = semver.satisfies(dshVersion, '>=0.4.0-rc.2', { includePrerelease: true })

// ---- 2. provider contract --------------------------------------------------
const skillPkgDir = join(scopeDir, 'dsh-skill')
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
    const definition = await provider.get(candidate, { signal, cwd: pkgRoot })
    if (!definition?.content?.trim()) problems.push(`${candidate.name}: empty body through get()`)
  }
  notes.push(`provider lists ${candidates.length} skills and loads every body`)
}

// ---- 4. client contract ----------------------------------------------------
requireSource(
  '@deepseek-ai/dsh-api-session-controller client session service',
  'dsh-api-session-controller',
  ['src/client/sessions/service.ts', 'lib/index.js'],
  ['byId', 'projectionsBySession', 'refreshProjections', 'binding(']
)
requireSource(
  '@deepseek-ai/dsh-api-session-controller session contract',
  'dsh-api-session-controller',
  ['src/client/contract/sessions.ts', 'lib/index.js'],
  ['refreshProjections(sessionId: SessionId)', 'binding(id: SessionId)']
)
requireSource(
  '@deepseek-ai/dsh-client-ui-session source',
  'dsh-client-ui-session',
  ['src/client/index.ts', 'lib/index.js'],
  ['useSessions', 'useProjection', 'useSession', 'sessionId', 'keyedHooks']
)
requireSource(
  '@deepseek-ai/dsh-client-locale source',
  'dsh-client-locale',
  ['src/client/index.ts', 'lib/index.js'],
  ['register(ns', 'bind(ns']
)
requireSource(
  '@deepseek-ai/dsh-client-ui-conversation slot contract',
  'dsh-client-ui-conversation',
  ['src/client/contract/slots.ts', 'lib/client.js'],
  ["'conversation.view'", 'ConvViewOwnerProps']
)
requireSource(
  '@deepseek-ai/dsh-client-modules module loader',
  'dsh-client-modules',
  ['src/boot-graph.ts', 'src/index.ts', 'lib/index.js'],
  ['__ModuleLoader__', 'load(']
)
notes.push('client contract exposes byId, projectionsBySession, refreshProjections, binding, useSessions, useProjection, useSession, sessionId, keyedHooks, locale, conversation.view slot and __ModuleLoader__')

// ---- 5. composer-overlay layout contract ----------------------------------
requireSource(
  '@deepseek-ai/dsh-client-ui-conversation ConversationContent source',
  'dsh-client-ui-conversation',
  ['src/client/skeleton/ConversationContent.tsx', 'lib/client.js'],
  ['--dsh-composer-height', 'data-conversation-scroll', 'data-composer-seat']
)
const conversationRootCss = requireSource(
  '@deepseek-ai/dsh-client-ui-conversation ConversationRoot styles',
  'dsh-client-ui-conversation',
  ['src/client/skeleton/ConversationRoot.module.css', 'lib/client.js'],
  []
)
if (modernClient) {
  if (conversationRootCss.includes('data-conversation-composer-overlay')) {
    problems.push('DSH 0.4 removed data-conversation-composer-overlay but ConversationRoot styles still reference it')
  }
  requireSource(
    '@deepseek-ai/dsh-client-ui-trajectory view styles',
    'dsh-client-ui-trajectory',
    ['src/client/views.module.css', 'lib/client.js'],
    ['margin-block: 1px calc(-1 * var(--dsh-composer-height, 152px))', 'flex: 1 1 0', 'z-index: 1']
  )
  notes.push('composer overlay: 0.4 flex View layout; client selects it from __DSH_BOOT__.release')
} else {
  if (!conversationRootCss.includes('data-conversation-composer-overlay')) {
    problems.push('DSH <0.4 conversation root styles no longer honour data-conversation-composer-overlay')
  }
  requireSource(
    '@deepseek-ai/dsh-client-ui-trajectory view styles',
    'dsh-client-ui-trajectory',
    ['src/client/views.module.css', 'lib/client.js'],
    ['height: 100%']
  )
  notes.push('composer overlay: legacy data-conversation-composer-overlay layout for DSH 0.2.2-0.3.x')
}
const clientSource = readFileSync(join(pkgRoot, 'client.js'), 'utf8')
for (const marker of [
  '__DSH_BOOT__',
  'data-conversation-composer-overlay',
  "marginBlock: '1px calc(-1 * var(--dsh-composer-height, 152px))'",
  'calc(var(--dsh-composer-height, 152px) + 28px)',
  'css.rootModern',
  'css.rootLegacy'
]) {
  if (!clientSource.includes(marker)) problems.push(`client.js no longer declares ${JSON.stringify(marker)}`)
}

// ---- 6. host contracts -----------------------------------------------------
requireSource(
  '@deepseek-ai/dsh-session-projection source',
  'dsh-session-projection',
  ['src/index.ts', 'lib/index.js'],
  ['stateSchema', 'stateVersion', 'viewSchema', 'summary']
)
requireSource(
  '@deepseek-ai/dsh-tool-subagent source',
  'dsh-tool-subagent',
  ['src/index.ts', 'lib/index.js'],
  ['agentPreset', 'allowedAgentPresets', 'agent_preset', 'maxDepth', 'modelSelection']
)
requireSource(
  '@deepseek-ai/dsh-subagent-spawn-in-process source',
  'dsh-subagent-spawn-in-process',
  ['src/index.ts', 'lib/index.js'],
  ['agentPreset', 'agentOptions', 'depthLimit']
)
notes.push('host contract exposes projection stateSchema/stateVersion/viewSchema, tool-subagent preset allowlist and spawn capabilities')

// ---- 7. host and preset rows ------------------------------------------------
// Schemastery validates a row's `config` when it activates: a missing field
// installs cleanly and only throws when mounted, as `pstack_agent` once did
// with "tool-fs-search: invalid config". `@deepseek-ai/dsh-agent-preset`
// exports a default class whose static `Config` holds the schema.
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
  const Config = typeof module.Config === 'function' ? module.Config : module.default?.Config
  if (typeof Config !== 'function') {
    problems.push(`${owner}/${plugin.id}: ${plugin.name} exports no Config schema to validate`)
    return
  }
  try {
    Config(plugin.config ?? {})
    validatedRows += 1
  } catch (error) {
    const detail = String(error?.message ?? error).split('\n').map((line) => line.trim()).filter(Boolean)
    problems.push(`${owner}/${plugin.id} (${plugin.name}): ${detail.join(' ')}`)
  }
}
let presetDefinitionCheck = null
try {
  const registryEntry = resolveFromDsh.resolve('@deepseek-ai/dsh-agent-preset-registry')
  presetDefinitionCheck = (await import(pathToFileURL(registryEntry).href)).entryListProblem
} catch {
  presetDefinitionCheck = null
}
for (const row of hostRows) {
  if (typeof row?.name !== 'string' || typeof row?.id !== 'string') continue
  await validateRow('patch', row)
  if (row.name === '@deepseek-ai/dsh-agent-preset') {
    for (const plugin of row?.config?.plugins ?? []) await validateRow(row.id, plugin)
    if (typeof presetDefinitionCheck === 'function') {
      let issue
      try {
        issue = presetDefinitionCheck(row.config?.plugins ?? [])
      } catch (error) {
        issue = String(error?.message ?? error)
      }
      if (issue) problems.push(`${row.id}: preset definition is invalid: ${typeof issue === 'string' ? issue : JSON.stringify(issue)}`)
    }
  }
}
notes.push(`validated ${validatedRows} host and preset plugin row(s) against their schemas`)

for (const note of notes) console.log(`ok ${note}`)
if (problems.length > 0) {
  for (const problem of problems) console.error(`FAIL ${problem}`)
  console.error(`\n${problems.length} compatibility problem(s)`)
  process.exit(1)
}
console.log('ok: DSH compatibility checks passed')
