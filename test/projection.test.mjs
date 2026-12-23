import assert from 'node:assert/strict'
import test from 'node:test'

import {
  MAX_TRACE_ENTRIES,
  PSTACK_ACTIVITY_KEY,
  createPstackActivityDefinition,
  registerPstackActivity
} from '../lib/projection.js'

const NAMES = new Set(['how', 'poteto-mode', 'unslop', 'why'])
const directPrompt = (text, time) => ({
  type: 'user/message',
  ...(time === undefined ? {} : { time }),
  data: { role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } }
})
const synthetic = (kind, text) => ({
  type: 'user/message',
  data: { role: 'user', content: [{ type: 'text', text }], source: { kind } }
})
const toolCall = (name, args, time) => ({
  type: 'tool/call',
  ...(time === undefined ? {} : { time }),
  data: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) }
})

function fold(events) {
  const definition = createPstackActivityDefinition(NAMES)
  return events.reduce(definition.apply, definition.init())
}

test('starts inactive with an empty trace and exposes the documented projection key', () => {
  const definition = createPstackActivityDefinition(NAMES)
  assert.equal(definition.key, PSTACK_ACTIVITY_KEY)
  assert.equal(definition.key, 'pstackActivity')
  assert.deepEqual(definition.init(), { active: false, reason: null, trace: [] })
  assert.deepEqual(definition.wire.view(definition.init()), definition.init())
})

test('a direct human prompt that starts with a pstack slash command records a trigger', () => {
  assert.deepEqual(fold([directPrompt('/how this repo works', 1000)]), {
    active: true,
    reason: 'slash:how',
    trace: [{ kind: 'trigger', name: 'how', at: 1000 }]
  })
  assert.deepEqual(fold([directPrompt('  /poteto-mode fix the bug')]).trace, [
    { kind: 'trigger', name: 'poteto-mode', at: null }
  ])
  assert.deepEqual(fold([directPrompt('/unslop.')]).trace, [{ kind: 'trigger', name: 'unslop', at: null }])
})

test('ordinary prompts and slash-like text do not activate or add trace entries', () => {
  for (const text of ['please run /how on this', 'https://example.com/how', '/unknown-command', '/howto is not a skill', '']) {
    const definition = createPstackActivityDefinition(NAMES)
    const state = definition.apply(definition.init(), directPrompt(text))
    assert.equal(state.active, false, text)
    assert.deepEqual(state.trace, [], text)
  }
})

test('synthetic contexts are ignored even when they start with a pstack command', () => {
  for (const kind of ['runtime-context', 'system', 'skill-catalog', 'notice']) {
    assert.equal(fold([synthetic(kind, '/how injected skill')]).active, false, `${kind} must not activate`)
  }
  assert.equal(fold([{ type: 'user/message', data: { content: [{ type: 'text', text: '/how' }] } }]).active, false)
})

test('a skill tool call records only this package skills with valid arguments', () => {
  assert.deepEqual(fold([toolCall('skill', { name: 'how' }, 2000)]), {
    active: true,
    reason: 'skill:how',
    trace: [{ kind: 'skill', name: 'how', at: 2000 }]
  })
  assert.equal(fold([toolCall('skill', { name: 'not-ours' })]).active, false)
  assert.equal(fold([toolCall('skill', '{"name":')]).active, false)
  assert.equal(fold([toolCall('skill', null)]).active, false)
  assert.equal(fold([toolCall('read', { name: 'how' })]).active, false)
})

test('a pstack_agent call records the preset and a clean, bounded label without the prompt', () => {
  const prompt = 'TOP SECRET prompt body that must never land in projection state'
  const state = fold([
    toolCall('pstack_agent', {
      description: '  Inspect\n the repo\tnow  ',
      prompt,
      agent_preset: 'pstack-comment-sicko'
    }, 3000)
  ])
  assert.equal(state.active, true)
  assert.equal(state.reason, 'pstack_agent')
  assert.deepEqual(state.trace, [{
    kind: 'agent',
    label: 'Inspect the repo now',
    preset: 'pstack-comment-sicko',
    at: 3000
  }])
  assert.equal(JSON.stringify(state).includes('TOP SECRET'), false)

  const long = fold([toolCall('pstack_agent', { description: 'x'.repeat(300) })])
  assert.equal(long.trace[0].label.length, 120)
  assert.equal(long.trace[0].preset, 'pstack-poteto-agent')
  assert.equal(long.trace[0].at, null)
})

test('an unreadable pstack_agent call still activates with safe defaults', () => {
  for (const args of ['{"prompt":', null, { prompt: 'no description' }]) {
    const state = fold([toolCall('pstack_agent', args)])
    assert.equal(state.active, true)
    assert.deepEqual(state.trace, [{
      kind: 'agent',
      label: null,
      preset: 'pstack-poteto-agent',
      at: null
    }])
  }
})

test('activation is sticky and later pstack events append in order', () => {
  const events = [
    directPrompt('/how explain this', 1000),
    directPrompt('thanks', 1100),
    toolCall('pstack_agent', { description: 'Trace the caller', agent_preset: 'pstack-poteto-agent' }, 1200),
    { type: 'assistant/message', time: 1300, data: { content: [] } },
    toolCall('skill', { name: 'unslop' }, 1400),
    toolCall('pstack_agent', { description: 'Review the wording', agent_preset: 'pstack-comment-sicko' }, 1500)
  ]
  assert.deepEqual(fold(events), {
    active: true,
    reason: 'slash:how',
    trace: [
      { kind: 'trigger', name: 'how', at: 1000 },
      { kind: 'agent', label: 'Trace the caller', preset: 'pstack-poteto-agent', at: 1200 },
      { kind: 'skill', name: 'unslop', at: 1400 },
      { kind: 'agent', label: 'Review the wording', preset: 'pstack-comment-sicko', at: 1500 }
    ]
  })
})

test('unrelated events return the same state reference', () => {
  const definition = createPstackActivityDefinition(NAMES)
  const initial = definition.init()
  assert.equal(definition.apply(initial, directPrompt('hello')), initial)
  assert.equal(definition.apply(initial, toolCall('subagent', { prompt: 'x' })), initial)
  const active = definition.apply(initial, directPrompt('/how'))
  assert.equal(definition.apply(active, { type: 'assistant/message', data: {} }), active)
  assert.equal(definition.apply(active, toolCall('skill', { name: 'unknown' })), active)
})

test('the trace is bounded to the newest entries and evicts the oldest', () => {
  const definition = createPstackActivityDefinition(NAMES)
  let state = definition.init()
  for (let index = 0; index < MAX_TRACE_ENTRIES + 5; index += 1) {
    state = definition.apply(state, toolCall('skill', { name: 'how' }, index))
  }
  assert.equal(state.active, true)
  assert.equal(state.trace.length, MAX_TRACE_ENTRIES)
  assert.equal(state.trace[0].at, 5)
  assert.equal(state.trace.at(-1).at, MAX_TRACE_ENTRIES + 4)

  state = definition.apply(state, toolCall('skill', { name: 'unslop' }, 999))
  assert.equal(state.trace.length, MAX_TRACE_ENTRIES)
  assert.equal(state.trace[0].at, 6)
  assert.deepEqual(state.trace.at(-1), { kind: 'skill', name: 'unslop', at: 999 })
  assert.equal(state.reason, 'skill:how', 'reason stays the first activation signal')
})

test('state and wire view conform to the strict activity schema', () => {
  const definition = createPstackActivityDefinition(NAMES)
  const active = fold([directPrompt('/how', 1000), toolCall('pstack_agent', { description: 'Go' }, 1100)])
  assert.equal(definition.stateSchema.safeParse(active).success, true)
  assert.equal(definition.stateSchema.safeParse({ active: true, reason: null }).success, false)
  assert.equal(definition.stateSchema.safeParse({ active: true, reason: null, trace: [], extra: 1 }).success, false)
  assert.equal(definition.stateSchema.safeParse({ active: 'yes', reason: null, trace: [] }).success, false)
  assert.equal(definition.stateSchema.safeParse({
    active: true, reason: null, trace: [{ kind: 'trigger', name: 'how', at: null, extra: true }]
  }).success, false)
  assert.equal(definition.stateSchema.safeParse({
    active: true, reason: null, trace: [{ kind: 'unknown', name: 'how', at: null }]
  }).success, false)
  assert.equal(definition.wire.summary, false)
})

test('registerPstackActivity registers the current definition on the registry', async () => {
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
  assert.equal(registered.stateVersion, 3)
  assert.equal(registered.stateSchema.safeParse({ active: true, reason: 'pstack_agent', trace: [] }).success, true)
})
