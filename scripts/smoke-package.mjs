#!/usr/bin/env node
/**
 * Pack this package, install the tarball into a clean directory, and load it
 * through its published entry points. Proves that the files the plugin actually
 * ships resolve and expose all 60 skills, without relying on the working tree.
 *
 * @module scripts/smoke-package
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const scratch = mkdtempSync(join(tmpdir(), 'pstack-dsh-smoke-'))
const problems = []

function run(args) {
  const result = spawnSync(npm, args, { cwd: root, encoding: 'utf8', env: process.env })
  if (result.status !== 0) {
    throw new Error(`npm ${args.join(' ')} failed:\n${result.stderr || result.stdout}`)
  }
  return result.stdout
}

try {
  const packed = run(['pack', '--pack-destination', scratch, '--silent']).trim().split('\n').filter(Boolean).at(-1)
  const tarball = join(scratch, packed)
  if (!existsSync(tarball)) throw new Error(`npm pack did not create ${tarball}`)

  run([
    'install', '--prefix', join(scratch, 'app'), '--ignore-scripts', '--no-audit',
    '--no-fund', '--no-save', '--package-lock=false', tarball
  ])
  const installed = join(scratch, 'app', 'node_modules', '@minus77', 'pstack-dsh')
  const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'))
  if (manifest.version !== pkg.version) problems.push(`installed version ${manifest.version} != ${pkg.version}`)
  if (!existsSync(join(installed, 'client.js'))) problems.push('client.js is missing from the tarball')
  if (!existsSync(join(installed, 'cordis.patch.yml'))) problems.push('cordis.patch.yml is missing from the tarball')
  if (!existsSync(join(installed, 'locale', 'zh.json'))) problems.push('locale/zh.json is missing from the tarball')

  const { apply } = await import(pathToFileURL(join(installed, 'lib', 'index.js')).href)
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
  if (!provider) problems.push('installed package did not register a skill provider')
  else {
    const signal = new AbortController().signal
    const candidates = await provider.list({ cwd: scratch, signal })
    if (candidates.length !== 60) problems.push(`installed provider listed ${candidates.length} skills, expected 60`)
    let loaded = 0
    for (const candidate of candidates) {
      const definition = await provider.get(candidate, { cwd: scratch, signal })
      if (definition?.content?.trim()) loaded += 1
    }
    if (loaded !== 60) problems.push(`installed provider loaded ${loaded} bodies, expected 60`)
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FAIL ${problem}`)
    process.exitCode = 1
  } else {
    console.log(`ok packed and loaded ${manifest.name}@${manifest.version}: 60 skills, 60 bodies, client.js, locales, cordis.patch.yml`)
  }
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
