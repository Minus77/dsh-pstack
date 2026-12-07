#!/usr/bin/env node
/**
 * Verify the shipped skills the way the DSH registry consumes them.
 *
 *   node scripts/verify-skills.mjs [--expect N] [--policy]
 *
 * Checks:
 *   1. `lib/index.js` registers a provider whose `list()` returns candidates.
 *   2. Every candidate parses: kebab-case name equals its directory, non-empty
 *      description, non-empty body from `get()`, directory resource base.
 *   3. Every relative markdown link and every `references/`/`scripts/` path
 *      mentioned inside a skill resolves to a file that ships in this package.
 *   4. With --policy: exactly the 19 hot skills are model-invocable, the other
 *      40 stay user-only, and setup-pstack is model+user invocable.
 *
 * Exits non-zero listing every offender.
 *
 * @module scripts/verify-skills
 */
import { readFile, stat } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply } from '../lib/index.js'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Exactly the skills whose `disable-model-invocation` the port removes. */
const MODEL_INVOCABLE = new Set([
  'unslop', 'how', 'why', 'architect', 'arena', 'swarm', 'interrogate', 'tdd',
  'no-comments', 'technical-writing', 'benchmark-checklist', 'blast-radius',
  'figure-it-out', 'show-me-your-work', 'create-verification-skill',
  'create-formal-verification-skill', 'maintain-verification-skill',
  'maintain-formal-verification-skill', 'statechart', 'setup-pstack'
])

function argValue(flag, fallback) {
  const index = process.argv.indexOf(flag)
  return index === -1 ? fallback : process.argv[index + 1]
}

const exceptionsFile = resolve(pkgRoot, 'port/verify-exceptions.json')
const exceptions = new Set(
  await readFile(exceptionsFile, 'utf8').then(JSON.parse).catch(() => [])
)
const expectCount = Number(argValue('--expect', '0'))
const checkPolicy = process.argv.includes('--policy')
const problems = []
const fail = (message) => problems.push(message)

// ---- 1. drive the real provider -------------------------------------------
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
if (!provider) throw new Error('apply() did not register a provider')

const signal = new AbortController().signal
const candidates = await provider.list({ cwd: process.cwd(), signal })
if (candidates.length !== expectCount) fail(`expected ${expectCount} skills, provider listed ${candidates.length}`)

const exists = async (path) => Boolean(await stat(path).catch(() => null))

for (const candidate of candidates) {
  const dir = String(candidate.locator)
  const dirName = dir.slice(dir.lastIndexOf('/') + 1)
  if (candidate.name !== dirName) fail(`${dirName}: candidate name "${candidate.name}" != directory name`)
  if (!candidate.description?.trim()) fail(`${candidate.name}: empty description`)
  const definition = await provider.get(candidate, { cwd: process.cwd(), signal })
  if (!definition) fail(`${candidate.name}: provider.get() returned nothing`)
  else {
    if (!definition.content?.trim()) fail(`${candidate.name}: empty body`)
    if (definition.resourceBase?.kind !== 'directory') fail(`${candidate.name}: no directory resourceBase`)
  }

  // relative markdown links inside the body
  const body = definition?.content ?? ''
  for (const match of body.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const target = match[1]
    if (/^(https?:|mailto:|#)/.test(target)) continue
    const clean = target.split('#')[0]
    if (!clean || clean.startsWith('/') || /[<>{}]/.test(clean)) continue
    if (exceptions.has(`${candidate.name}:${target}`)) continue
    if (!(await exists(join(dir, clean)))) fail(`${candidate.name}: broken relative link ${target}`)
  }
  // quoted resource paths
  for (const match of body.matchAll(/`((?:\.\.\/|references\/|scripts\/|assets\/)[^`\s]+)`/g)) {
    const target = match[1].split('#')[0]
    if (/[<>{}]/.test(target)) continue
    if (exceptions.has(`${candidate.name}:${target}`)) continue
    if (!(await exists(join(dir, target)))) fail(`${candidate.name}: missing resource ${target}`)
  }

  if (checkPolicy) {
    const wantModel = MODEL_INVOCABLE.has(candidate.name)
    if (candidate.invocation.modelInvocable !== wantModel) {
      fail(`${candidate.name}: modelInvocable=${candidate.invocation.modelInvocable}, want ${wantModel}`)
    }
    if (!candidate.invocation.userInvocable) fail(`${candidate.name}: userInvocable=false`)
  }
}

// ---- YAML edge cases -------------------------------------------------------
for (const edge of ['make-bot-ui', 'maintain-formal-verification-skill']) {
  const candidate = candidates.find((item) => item.name === edge)
  if (candidate && !candidate.description.includes(' ')) fail(`${edge}: description did not survive YAML parsing`)
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`FAIL ${problem}`)
  console.error(`\n${problems.length} problem(s)`)
  process.exit(1)
}
const hot = checkPolicy ? candidates.filter((c) => c.invocation.modelInvocable).length : 'n/a'
console.log(`ok: ${candidates.length} skills, model-invocable=${hot}, exceptions=${exceptions.size}`)
