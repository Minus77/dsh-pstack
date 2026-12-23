#!/usr/bin/env node
/**
 * Run this repository's contract tests on every supported Node version.
 *
 * Node 22 and 24 treat a positional `test` argument as a module, not a
 * directory. Discover the files here and pass explicit paths so the same
 * command works on Node 22, 24, 26, and on Windows.
 *
 * @module scripts/run-tests
 */
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files = []

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) walk(path)
    else if (entry.name.endsWith('.test.mjs')) files.push(relative(root, path))
  }
}

walk(join(root, 'test'))
if (files.length === 0) {
  console.error('no test files found under test/')
  process.exit(1)
}

const result = spawnSync(process.execPath, ['--test', ...files], { cwd: root, stdio: 'inherit' })
process.exit(result.status ?? 1)
