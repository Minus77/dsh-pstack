#!/usr/bin/env node
/**
 * Reject Cursor-only vocabulary in shipped skill content.
 *
 *   node scripts/lint-no-cursor-terms.mjs [--only <prefix>]...
 *
 * Scanned roots: `skills/`, `agents/`, `docs/guide/`. The mapping contract
 * (`docs/harness/dsh.md`) and provenance documents (README, NOTICE, docs/design,
 * port/) are not scanned: they legitimately quote the old vocabulary.
 *
 * `--only` narrows the scan to one or more repo-relative prefixes, which is how
 * each rewrite batch gates itself before the whole tree is clean.
 *
 * @module scripts/lint-no-cursor-terms
 */
import { readdir, readFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SCAN_ROOTS = ['skills', 'agents', 'docs/guide']

/** Each pattern is matched literally unless it is a RegExp. */
const TOKENS = [
  '~/.cursor',
  '.cursor/',
  '.cursor{',
  '.cursor-plugin',
  'subagent_type',
  'AskQuestion',
  'TodoWrite',
  'Task subagent',
  'Task(',
  'claude-opus',
  'claude-fable',
  'claude-sonnet',
  'gemini-4-',
  'gemini-3-',
  'Bugbot',
  'control-ui',
  'control-cli',
  '/deslop',
  '~/.claude',
  '~/.codex',
  'pstack-models.mdc',
  'environment: "cloud"',
  'run_in_background',
  '/loop',
  /\bCursor\b/
]

function collectOnlyPrefixes() {
  const prefixes = []
  for (let index = 2; index < process.argv.length; index += 1) {
    if (process.argv[index] === '--only') prefixes.push(process.argv[index + 1])
  }
  return prefixes
}

const only = collectOnlyPrefixes()
const offenders = []

// Provenance files may quote the old vocabulary; shipped content may not.
const allowlistFile = join(pkgRoot, 'port', 'lint-allowlist.json')
let allowlist = []
try {
  allowlist = JSON.parse(await readFile(allowlistFile, 'utf8'))
} catch {
  allowlist = []
}
const allowlisted = (file) => {
  const rel = relative(pkgRoot, file)
  return allowlist.some((prefix) => rel === prefix || rel.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`))
}

async function walk(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
      await walk(full)
    } else if (entry.name.endsWith('.md')) {
      await check(full)
    }
  }
}

async function check(file) {
  if (allowlisted(file)) return
  const text = await readFile(file, 'utf8')
  const lines = text.split('\n')
  lines.forEach((line, index) => {
    for (const token of TOKENS) {
      const hit = token instanceof RegExp ? token.test(line) : line.includes(token)
      if (hit) offenders.push(`${relative(pkgRoot, file)}:${index + 1}: ${String(token)}`)
    }
  })
}

for (const prefix of only.length ? only : SCAN_ROOTS) {
  const target = resolve(pkgRoot, prefix)
  if (target.endsWith('.md')) await check(target)
  else await walk(target)
}

if (offenders.length > 0) {
  for (const offender of offenders) console.error(`FAIL ${offender}`)
  console.error(`\n${offenders.length} Cursor token(s) in shipped content`)
  process.exit(1)
}
console.log(`ok: no Cursor tokens in ${only.length ? only.join(', ') : SCAN_ROOTS.join(', ')}`)
