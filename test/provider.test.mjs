import assert from 'node:assert/strict'
import test from 'node:test'

import { apply, inject, name } from '../lib/index.js'

const HOT_SKILLS = [
  'architect', 'arena', 'benchmark-checklist', 'blast-radius',
  'create-formal-verification-skill', 'create-verification-skill',
  'figure-it-out', 'how', 'interrogate', 'maintain-formal-verification-skill',
  'maintain-verification-skill', 'no-comments', 'setup-pstack', 'show-me-your-work',
  'statechart', 'swarm', 'tdd', 'technical-writing', 'unslop', 'why'
]

function mountProvider() {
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
  assert.ok(provider, 'apply() registers a skill provider')
  return provider
}

test('provider identity and services match the bundle contract', () => {
  assert.equal(name, 'pstack-dsh')
  assert.deepEqual(inject, ['skills', 'sessionProjections'])
})

test('lists all 60 skills and every body through the public provider interface', async () => {
  const provider = mountProvider()
  const signal = new AbortController().signal
  const candidates = await provider.list({ cwd: process.cwd(), signal })

  assert.equal(candidates.length, 60)
  assert.equal(new Set(candidates.map(candidate => candidate.name)).size, 60)
  assert.ok(candidates.every(candidate => candidate.provider === 'pstack-dsh'))

  for (const candidate of candidates) {
    const definition = await provider.get(candidate, { cwd: process.cwd(), signal })
    assert.ok(definition, `${candidate.name} resolves through get()`)
    assert.equal(definition.name, candidate.name)
    assert.ok(definition.content.trim().length > 0, `${candidate.name} has a body`)
    assert.equal(definition.resourceBase?.kind, 'directory')
    assert.equal(definition.resourceBase?.path, candidate.locator)
  }
})

test('catalog exposes exactly the hot skill set and keeps every skill user-invocable', async () => {
  const provider = mountProvider()
  const candidates = await provider.list({ cwd: process.cwd(), signal: new AbortController().signal })

  const modelInvocable = candidates
    .filter(candidate => candidate.invocation.modelInvocable)
    .map(candidate => candidate.name)
    .sort()

  assert.deepEqual(modelInvocable, HOT_SKILLS)
  assert.ok(candidates.every(candidate => candidate.invocation.userInvocable))
  assert.ok(candidates.every(candidate => typeof candidate.description === 'string' && candidate.description.trim()))
})

test('a fresh listing reflects candidate metadata without leaking mutable state', async () => {
  const provider = mountProvider()
  const first = await provider.list({ cwd: process.cwd(), signal: new AbortController().signal })
  first[0].invocation.modelInvocable = false
  first.length = 0
  const second = await provider.list({ cwd: process.cwd(), signal: new AbortController().signal })
  assert.equal(second.length, 60)
  assert.ok(second.some(candidate => candidate.invocation.modelInvocable))
})
