// pstack-dsh: the host skill provider that publishes pstack's `skills/` tree
// to the DeepSeek Harness `ctx.skills` registry.
//
// Discovery is one level deep (`skills/<name>/SKILL.md`), matching the
// registry's own convention. Frontmatter is parsed with YAML so folded and
// quoted descriptions survive. Bodies are re-read on every `get()`, so a body
// edit needs no invalidation; the catalog changes only when the rule set
// changes, at which point the provider is re-registered on reload.
//
// Invocation mapping follows pstack's upstream flags:
//   disable-model-invocation: true -> modelInvocable: false, userInvocable: true
//   user-invocable: false          -> userInvocable: false
// Everything else is invocable from both surfaces.
//
// @module pstack-dsh

import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { registerPstackActivity } from './projection.js'

/** Provider name shown in the registry and in load errors. */
export const name = 'pstack-dsh'

/** The registry services this plugin contributes to. */
export const inject = ['skills', 'sessionProjections']

const PROVIDER_NAME = name
/** Registry rank for packaged providers: below project roots, above system ones. */
const SKILL_RANK = 550
const SKILLS_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills')
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const TRUE_WORDS = new Set(['true', 'yes', 'on', '1'])
const FALSE_WORDS = new Set(['false', 'no', 'off', '0'])

/** Coerce one invocation flag using DSH's strict boolean grammar. */
function readFlag(value, field) {
  if (value === undefined || value === null) return undefined
  if (typeof value === 'boolean') return value
  if (value === 1 || value === 0) return value === 1
  if (typeof value === 'string') {
    const word = value.trim().toLowerCase()
    if (TRUE_WORDS.has(word)) return true
    if (FALSE_WORDS.has(word)) return false
  }
  throw new Error(`${field}: expected a boolean, got ${JSON.stringify(value)}`)
}

/** Split YAML frontmatter from the markdown body. */
function splitFrontmatter(text, file) {
  if (!text.startsWith('---')) throw new Error(`${file}: missing YAML frontmatter`)
  const end = text.indexOf('\n---', 3)
  if (end === -1) throw new Error(`${file}: unterminated YAML frontmatter`)
  const raw = text.slice(3, end)
  const body = text.slice(end + 4).replace(/^\r?\n/, '')
  let data
  try {
    data = parseYaml(raw) ?? {}
  } catch (error) {
    throw new Error(`${file}: invalid YAML frontmatter: ${error.message}`)
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${file}: frontmatter must be a mapping`)
  }
  return { data, body }
}

/** Parse one SKILL.md into the parts both list() and get() need. */
function parseSkill(text, dirName, file) {
  const { data, body } = splitFrontmatter(text, file)
  const skillName = data.name
  const description = data.description
  if (typeof skillName !== 'string' || !SKILL_NAME.test(skillName)) {
    throw new Error(`${file}: invalid skill name ${JSON.stringify(skillName)}`)
  }
  if (skillName !== dirName) throw new Error(`${file}: name "${skillName}" != directory "${dirName}"`)
  if (typeof description !== 'string' || description.trim() === '') {
    throw new Error(`${file}: description is required`)
  }
  const modelInvocable = readFlag(data['disable-model-invocation'], file) !== true
  const userInvocable = readFlag(data['user-invocable'], file) !== false
  return {
    name: skillName,
    description: description.trim(),
    ...(typeof data.whenToUse === 'string' ? { whenToUse: data.whenToUse } : {}),
    invocation: { modelInvocable, userInvocable },
    metadata: data,
    body
  }
}

/** List every skill directory and turn its SKILL.md into a candidate. */
async function listCandidates(signal) {
  let entries
  try {
    entries = await readdir(SKILLS_ROOT, { withFileTypes: true })
  } catch {
    return []
  }
  const candidates = []
  for (const entry of entries) {
    if (signal?.aborted) break
    if (!entry.isDirectory()) continue
    const dir = join(SKILLS_ROOT, entry.name)
    const file = join(dir, 'SKILL.md')
    let text
    try {
      text = await readFile(file, 'utf8')
    } catch {
      continue
    }
    if (signal?.aborted) break
    const skill = parseSkill(text, entry.name, file)
    candidates.push({
      name: skill.name,
      description: skill.description,
      ...(skill.whenToUse !== undefined ? { whenToUse: skill.whenToUse } : {}),
      invocation: skill.invocation,
      source: 'custom',
      provider: PROVIDER_NAME,
      rank: SKILL_RANK,
      locator: dir,
      path: file,
      metadata: skill.metadata
    })
  }
  return candidates.sort((a, b) => a.name.localeCompare(b.name))
}

/** Load the current body for one candidate. */
async function getDefinition(candidate, signal) {
  const dir = String(candidate.locator)
  const file = join(dir, 'SKILL.md')
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch {
    return undefined
  }
  if (signal?.aborted) return undefined
  const skill = parseSkill(text, candidate.name, file)
  if (skill.name !== candidate.name) return undefined
  return {
    name: skill.name,
    description: skill.description,
    ...(skill.whenToUse !== undefined ? { whenToUse: skill.whenToUse } : {}),
    invocation: skill.invocation,
    source: 'custom',
    provider: PROVIDER_NAME,
    resourceBase: { kind: 'directory', path: dir },
    path: file,
    metadata: skill.metadata,
    content: skill.body
  }
}

/** Register the pstack provider on the skill registry. */
export function apply(ctx) {
  ctx.skills.registerProvider((control) => ({
    name: PROVIDER_NAME,
    list: (options) => listCandidates(options?.signal ?? control.signal),
    get: (candidate, options) => getDefinition(candidate, options?.signal ?? control.signal)
  }))

  // Host half: publish `pstackActivity` so the browser tab stays hidden until
  // this Session actually runs pstack. Registration is async; the client sees
  // the value once the first read lands.
  registerPstackActivity(ctx.sessionProjections).catch((error) => {
    ctx.logger?.warn?.('pstack-dsh: pstackActivity projection unavailable: %s', error?.message ?? error)
  })
}

export default { name, inject, apply }
