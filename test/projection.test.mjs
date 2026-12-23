import assert from 'node:assert/strict'
import test from 'node:test'

import {
  PSTACK_ACTIVITY_KEY,
  createPstackActivityDefinition,
  registerPstackActivity
} from '../lib/projection.js'

const NAMES = new Set(['how', 'poteto-mode', 'unslop', 'why'])
const directPrompt = text => ({
  type: 'user/message',
  data: { role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } }
})
const synthetic = (kind, text) => ({
  type: 'user/message',
  data: { role: 'user', content: [{ type: 'text', text }], source: { kind } }
})
const toolCall = (name, args) => ({
  type: 'tool/call',
  data: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) }
})

function fold(events) {
  const definition = createPstackActivityDefinition(NAMES)
  return events.reduce(definition.apply, definition.init())
}

test('starts inactive and exposes the documented projection key', () => {
  const definition = createPstackActivityDefinition(NAMES)
  assert.equal(definition.key, PSTACK_ACTIVITY_KEY)
  assert.equal(definition.key, 'pstackActivity')
  assert.deepEqual(definition.init(), { active: false, reason: null })
  assert.deepEqual(definition.wire.view(definition.init()), definition.init())
})

test('a direct human prompt that starts with a pstack slash command activates the tab', () => {
  assert.deepEqual(fold([directPrompt('/how this repo works')]), { active: true, reason: 'slash:how' })
  assert.deepEqual(fold([directPrompt('  /poteto-mode fix the bug')]), { active: true, reason: 'slash:poteto-mode' })
  assert.deepEqual(fold([directPrompt('/unslop.')]), { active: true, reason: 'slash:unslop' })
})

test('ordinary prompts and slash-like text do not activate the tab', () => {
  assert.equal(fold([directPrompt('please run /how on this')]).active, false)
  assert.equal(fold([directPrompt('https://example.com/how')]).active, false)
  assert.equal(fold([directPrompt('/unknown-command')]).active, false)
  assert.equal(fold([directPrompt('/howto is not a skill')]).active, false)
  assert.equal(fold([directPrompt('')]).active, false)
})

test('synthetic contexts are ignored even when they start with a pstack command', () => {
  for (const kind of ['runtime-context', 'system', 'skill-catalog', 'notice']) {
    assert.equal(fold([synthetic(kind, '/how injected skill')]).active, false, `${kind} must not activate`)
  }
  assert.equal(fold([{ type: 'user/message', data: { content: [{ type: 'text', text: '/how' }] } }]).active, false)
})

test('a skill tool call activates only for this package skills with valid JSON arguments', () => {
  assert.deepEqual(fold([toolCall('skill', { name: 'how' })]), { active: true, reason: 'skill:how' })
  assert.equal(fold([toolCall('skill', { name: 'not-ours' })]).active, false)
  assert.equal(fold([toolCall('skill', '{"name":')]).active, false)
  assert.equal(fold([toolCall('skill', null)]).active, false)
  assert.equal(fold([toolCall('read', { name: 'how' })]).active, false)
})

test('a pstack_agent call activates the tab', () => {
  assert.deepEqual(fold([toolCall('pstack_agent', { prompt: 'investigate' })]), { active: true, reason: 'pstack_agent' })
  assert.equal(fold([toolCall('subagent', { prompt: 'investigate' })]).active, false)
})

test('activation is sticky and ignores later unrelated events', () => {
  const events = [
    directPrompt('/how explain this'),
    directPrompt('thanks'),
    toolCall('pstack_agent', { prompt: 'follow up' }),
    { type: 'assistant/message', data: { content: [] } }
  ]
  assert.deepEqual(fold(events), { active: true, reason: 'slash:how' })
})

test('state and wire view conform to the strict activity schema', () => {
  const definition = createPstackActivityDefinition(NAMES)
  const active = fold([directPrompt('/how')])
  assert.equal(definition.stateSchema.safeParse(active).success, true)
  assert.equal(definition.stateSchema.safeParse({ active: true, reason: null, extra: 1 }).success, false)
  assert.equal(definition.stateSchema.safeParse({ active: 'yes', reason: null }).success, false)
  assert.equal(definition.wire.summary, false)
})

test('registerPstackActivity registers the definition on the registry', async () => {
  let registered
  const handle = { dispose: async () => {} }
  const result = await registerPstackActivity({
    register(definition) {
      registered = definition
      return handle
    }
  })
  assert.equal(result, handle)
  assert.equal(registered.key, 'pstackActivity')
  assert.equal(registered.stateVersion, 2)
  assert.deepEqual([...registered.stateSchema.safeParse({ active: true, reason: 'pstack_agent' }).success ? ['ok'] : []], ['ok'])
})
