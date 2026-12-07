#!/usr/bin/env node
/**
 * Report what upstream pstack changed since the snapshot this port was based on.
 *
 *   node scripts/upstream-report.mjs [--upstream <checkout>] [--ref <git-ref>] [--out <file>]
 *
 * The vendored tree is rewritten in place, so an automatic merge is not
 * possible: this tool names the files a human or agent must port again, and
 * which rewrite batch owns each one. It never modifies content.
 *
 * The upstream checkout is `.upstream/pstack` by default (gitignored). When it
 * is missing the tool prints the fetch commands and exits 0.
 *
 * @module scripts/upstream-report
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const upstreamJson = JSON.parse(readFileSync(join(pkgRoot, 'upstream.json'), 'utf8'))

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? fallback : process.argv[index + 1]
}

const upstreamDir = resolve(pkgRoot, arg('upstream', '.upstream/pstack'))
const ref = arg('ref', 'origin/main')
const base = arg('base', upstreamJson.baseCommit)
const out = arg('out', undefined)

if (!existsSync(join(upstreamDir, '.git'))) {
  console.log(`No upstream checkout at ${upstreamDir}\n`)
  console.log('Fetch the pinned snapshot and the current tip, then diff it:')
  console.log(`  git clone --filter=blob:none https://github.com/backnotprop/pstack.git ${upstreamDir}`)
  console.log(`  git -C ${upstreamDir} fetch --depth 1 --no-tags ${upstreamJson.repo} ${base.slice(0, 12)}`)
  console.log(`  git -C ${upstreamDir} fetch --depth 1 origin main`)
  process.exit(0)
}

/** Which rewrite batch owns a changed path. */
const BATCHES = [
  ['batch 4 (entry + playbooks)', /^skills\/poteto-mode\//],
  ['batch 5 (principles)', /^skills\/principle-/],
  ['batch 6 (investigation + writing)', /^skills\/(how|why|teach|recall|ketchup|ketchup-video|in-your-own-words|sharpen|reframe|bro|poteto-help|automate-me|reflect|unslop|technical-writing|no-prose)\//],
  ['batch 7 (engineering + verification)', /^skills\/(architect|blast-radius|tdd|correct|benchmark-checklist|typescript-best-practices|create-verification-skill|maintain-verification-skill|create-formal-verification-skill|maintain-formal-verification-skill|statechart|show-me-your-work)\//],
  ['batch 8 (delegation + meta)', /^skills\/(arena|swarm|interrogate|figure-it-out|make-bot-ui|no-comments)\//],
  ['batch 8 (personas)', /^agents\//],
  ['batch 10 (guide)', /^docs\/guide\//],
  ['not vendored (excluded)', /^(automations|mirror-assets|assets|\.cursor-plugin|docs\/harness|SYNC-LOG\.md|MIRROR\.md)/]
]

function batchOf(path) {
  for (const [label, pattern] of BATCHES) if (pattern.test(path)) return label
  if (path.startsWith('skills/')) return 'batch 6-8 (assign by skill)'
  return 'unmapped'
}

function git(...args) {
  return execFileSync('git', ['-C', upstreamDir, ...args], { encoding: 'utf8' })
}

let head
try {
  head = git('rev-parse', '--short', ref).trim()
} catch {
  console.log(`Cannot resolve ref ${ref} in ${upstreamDir}; fetching origin first.`)
  try {
    git('fetch', '--depth', '1', '--no-tags', 'origin', 'main')
    head = git('rev-parse', '--short', ref).trim()
  } catch (error) {
    console.error(`Cannot fetch upstream: ${error.message}`)
    process.exit(2)
  }
}

const changed = git('diff', '--name-status', `${base}..${ref}`, '--', 'skills', 'agents', 'docs/guide', 'docs/harness', 'automations', 'plugin.json')
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const [status, ...rest] = line.split('\t')
    return { status, path: rest.join('\t') }
  })

const groups = new Map()
for (const entry of changed) {
  const label = batchOf(entry.path)
  if (!groups.has(label)) groups.set(label, [])
  groups.get(label).push(entry)
}

const lines = []
lines.push(`# Upstream report`)
lines.push('')
lines.push(`- repository: ${upstreamJson.repo}`)
lines.push(`- baseline:   ${base} (${upstreamJson.baseVersion})`)
lines.push(`- compared:   ${ref} (${head})`)
lines.push(`- changed:    ${changed.length} file(s)`)
lines.push('')

for (const [label, entries] of [...groups.entries()].sort()) {
  lines.push(`## ${label}`)
  lines.push('')
  for (const entry of entries) lines.push(`- ${entry.status} \`${entry.path}\``)
  lines.push('')
}

const versionFile = changed.find((entry) => entry.path === 'plugin.json')
if (versionFile) {
  try {
    const version = JSON.parse(git('show', `${ref}:plugin.json`)).version
    lines.push(`Upstream plugin.json version: ${version} (bump upstream.json after porting)`)
  } catch {
    // plugin.json unreadable at that ref: the report already lists it.
  }
}

const report = lines.join('\n')
if (out) {
  writeFileSync(resolve(pkgRoot, out), `${report}\n`)
  console.log(`wrote ${out}`)
} else {
  console.log(report)
}
