import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const CLIENT_SOURCE = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function createReactRuntime() {
  const state = { refs: [], memos: [], effects: [], pending: [], index: 0 }
  const sameDeps = (left, right) =>
    Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => Object.is(value, right[index]))

  const react = {
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children: children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false) }
    },
    useMemo(factory, deps) {
      const slot = state.index++
      const previous = state.memos[slot]
      if (previous && sameDeps(previous.deps, deps)) return previous.value
      const value = factory()
      state.memos[slot] = { value, deps }
      return value
    },
    useRef(initial) {
      const slot = state.index++
      if (!(slot in state.refs)) state.refs[slot] = { current: initial }
      return state.refs[slot]
    },
    useEffect(effect, deps) {
      state.pending.push({ slot: state.index++, effect, deps })
    }
  }

  return {
    react,
    begin() {
      state.index = 0
      state.pending = []
    },
    flush() {
      for (const { slot, effect, deps } of state.pending) {
        const previous = state.effects[slot]
        if (previous && sameDeps(previous.deps, deps)) continue
        state.effects[slot] = { deps }
        effect()
      }
    }
  }
}

function renderText(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderText).join(' ')
  if (typeof node.type === 'function') return renderText(node.type(node.props))
  return (node.children ?? []).map(renderText).join(' ')
}

function createScheduler() {
  let nextId = 1
  const timers = new Map()
  return {
    setTimeout(callback) {
      const id = nextId++
      timers.set(id, callback)
      return id
    },
    clearTimeout(id) {
      timers.delete(id)
    },
    flush() {
      while (timers.size > 0) {
        const [id, callback] = timers.entries().next().value
        timers.delete(id)
        callback()
      }
    }
  }
}

function loadClientFactory(react, scheduler = createScheduler(), { releaseVersion = '0.4.0-rc.2' } = {}) {
  let loaded
  const window = {
    __ModuleLoader__: {
      load(definition) {
        loaded = definition
      }
    }
  }
  if (releaseVersion !== null) window.__DSH_BOOT__ = { release: { version: releaseVersion } }
  vm.runInNewContext(CLIENT_SOURCE, {
    window,
    setTimeout: scheduler.setTimeout,
    clearTimeout: scheduler.clearTimeout
  }, { filename: 'client.js' })
  assert.ok(loaded, 'client registers with the DSH module loader')
  assert.equal(loaded.id, '@minus77/pstack-dsh')
  return loaded.factory(requireName => {
    assert.equal(requireName, 'react')
    return react
  })
}

function createHarness({ active = false } = {}) {
  const state = {
    active,
    currentSession: 'parent-1',
    currentListeners: new Set(),
    activityListeners: new Set(),
    registrations: [],
    disposals: [],
    locales: [],
    subscriptions: 0,
    unsubscriptions: 0,
    effects: []
  }
  const face = {
    getSnapshot: () => ({ active: state.active, reason: state.active ? 'slash:how' : null, trace: [] }),
    subscribe(listener) {
      state.activityListeners.add(listener)
      state.subscriptions += 1
      return () => {
        state.activityListeners.delete(listener)
        state.unsubscriptions += 1
      }
    }
  }
  const current = {
    getSnapshot: () => ({ key: state.currentSession }),
    subscribe(listener) {
      state.currentListeners.add(listener)
      return () => state.currentListeners.delete(listener)
    }
  }
  const ctx = {
    effect(factory) {
      state.effects.push(factory())
    },
    locale: {
      register(namespace, dictionaries) {
        state.locales.push({ namespace, dictionaries })
        return () => {}
      },
      bind(namespace) {
        return key => `${namespace}.${key}`
      }
    },
    sessions: {
      binding(sessionId) {
        if (sessionId !== 'parent-1') return undefined
        return {
          session: {
            projections: {
              faceOf(key) {
                assert.equal(key, 'pstackActivity')
                return face
              }
            }
          }
        }
      },
      async refreshProjections() {}
    },
    uiSession: { adapter: { current } },
    slots: {
      inject(slot, callback) {
        assert.equal(slot, 'conversation.view')
        return callback()
      },
      register(options, component) {
        const entry = { options, component, disposed: false }
        state.registrations.push(entry)
        return () => {
          entry.disposed = true
          state.disposals.push(entry)
        }
      }
    }
  }

  return {
    state,
    ctx,
    setActive(value) {
      state.active = value
      for (const listener of [...state.activityListeners]) listener()
    },
    switchSession(sessionId) {
      state.currentSession = sessionId
      for (const listener of [...state.currentListeners]) listener()
    },
    dispose() {
      for (const cleanup of state.effects) cleanup?.()
    }
  }
}

const listFixture = ({ childRunning = true, tokens = 1234 } = {}) => ({
  ids: ['parent-1', 'child-1'],
  byId: {
    'parent-1': {
      id: 'parent-1', title: 'Raw parent title', displayTitle: 'Fix the auth bug',
      running: true, blank: false, updatedAt: 2, retainedBy: {}
    },
    'child-1': {
      id: 'child-1', title: 'Raw child title', displayTitle: 'Research the child flow',
      running: childRunning, blank: false, updatedAt: 1, retainedBy: {}, origin: 'subagent', parentId: 'parent-1'
    }
  },
  phase: 'ready',
  projectionsBySession: {
    'child-1': { values: { tokenUsage: { outputTokens: tokens } }, state: 'ready', error: null }
  }
})

const playbookFixture = ({ childRunning = true, tokens = 1234 } = {}) => ({
  sessionId: 'parent-1',
  session: { running: true },
  list: listFixture({ childRunning, tokens }),
  projections: {
    pstackActivity: {
      active: true,
      reason: 'slash:poteto-mode',
      trace: [
        { kind: 'trigger', name: 'poteto-mode', at: 1000 },
        { kind: 'skill', name: 'architect', at: 2000 },
        { kind: 'agent', label: 'research-child', preset: 'pstack-comment-sicko', at: 3000 }
      ]
    },
    todos: [
      { content: 'Checkout the branch', status: 'pending' },
      { content: 'Run tests', status: 'completed' },
      { content: 'Review the diff', status: 'completed' },
      { content: 'Open a PR', status: 'pending' }
    ],
    subagentCatalog: [{ id: 'child-1', mode: 'one-shot', label: 'research-child', createdAt: 1 }],
    sessionStats: { turns: 2, steps: 3, llmMs: 2000, toolMs: 500, ttftMs: 300, ttftSteps: 3, decodeMs: 100, decodeTokens: 100 },
    tokenUsage: { outputTokens: 590, uncachedInputTokens: 500, cacheReadTokens: 100, cacheWriteTokens: 0 },
    contextPressure: { projectedTokens: 2000, pressureTokens: 1900, contextWindow: 10000 },
    contextBreakdown: { systemTokens: 100, toolsTokens: 100, messageTokens: 1800 }
  }
})

const directFixture = () => ({
  sessionId: 'parent-1',
  session: { running: false },
  list: {
    ids: ['parent-1'],
    byId: {
      'parent-1': { id: 'parent-1', title: 'Repo question', displayTitle: 'Explain this repo', running: false, blank: false, updatedAt: 1, retainedBy: {} }
    },
    phase: 'ready',
    projectionsBySession: {}
  },
  projections: {
    pstackActivity: {
      active: true,
      reason: 'slash:how',
      trace: [
        { kind: 'trigger', name: 'how', at: 1000 },
        { kind: 'agent', label: 'Inspect the repo', preset: 'pstack-poteto-agent', at: 2000 }
      ]
    },
    todos: [],
    subagentCatalog: [],
    tokenUsage: { outputTokens: 805, uncachedInputTokens: 500, cacheReadTokens: 100, cacheWriteTokens: 0 }
  }
})

function createViewHarness({ releaseVersion = '0.4.0-rc.2' } = {}) {
  const runtime = createReactRuntime()
  const scheduler = createScheduler()
  const plugin = loadClientFactory(runtime.react, scheduler, { releaseVersion })
  const harness = createHarness({ active: true })
  plugin.apply(harness.ctx)
  scheduler.flush()
  const [{ options, component }] = harness.state.registrations
  const dictionaries = harness.state.locales[0].dictionaries
  const refreshCalls = []
  const refresh = id => {
    refreshCalls.push(id)
    return Promise.resolve()
  }
  const t = key => dictionaries.en[key] ?? key

  return {
    options,
    component,
    refreshCalls,
    t,
    renderTree(fixture, overrides = {}) {
      runtime.begin()
      const tree = component({
        useProjection: key => fixture.projections[key],
        useSession: selector => selector(fixture.session ?? { running: false }),
        useSessions: selector => selector(fixture.list),
        refresh,
        t,
        sessionId: fixture.sessionId ?? 'parent-1',
        ...overrides
      })
      runtime.flush()
      return tree
    },
    render(fixture, overrides = {}) {
      return renderText(this.renderTree(fixture, overrides))
    }
  }
}

test('factory returns a plugin with the client services it needs', () => {
  const plugin = loadClientFactory(createReactRuntime().react)
  assert.deepEqual([...plugin.inject], ['slots', 'locale', 'sessions', 'uiSession'])
  assert.equal(typeof plugin.apply, 'function')
})

test('locale dictionaries cover the same keys in English and Chinese', () => {
  const plugin = loadClientFactory(createReactRuntime().react)
  const harness = createHarness()
  plugin.apply(harness.ctx)

  assert.equal(harness.state.locales.length, 1)
  const [{ namespace, dictionaries }] = harness.state.locales
  assert.equal(namespace, 'pstack')
  assert.deepEqual(Object.keys(dictionaries).sort(), ['en', 'zh'])
  assert.deepEqual(Object.keys(dictionaries.zh).sort(), Object.keys(dictionaries.en).sort())
  for (const [key, value] of Object.entries(dictionaries.en)) {
    assert.equal(typeof value, 'string', `en.${key} is a string`)
    assert.ok(value.trim().length > 0, `en.${key} is non-empty`)
  }
  for (const [key, value] of Object.entries(dictionaries.zh)) {
    assert.ok(value.trim().length > 0, `zh.${key} is non-empty`)
  }
})

test('the tab is absent until pstackActivity is active in the current session', () => {
  const scheduler = createScheduler()
  const plugin = loadClientFactory(createReactRuntime().react, scheduler)
  const harness = createHarness({ active: false })
  plugin.apply(harness.ctx)
  scheduler.flush()

  assert.equal(harness.state.registrations.length, 0)
  assert.equal(harness.state.subscriptions, 1, 'watches activity for the current session')

  harness.setActive(true)
  scheduler.flush()
  assert.equal(harness.state.registrations.length, 1)
  const [{ options }] = harness.state.registrations
  assert.equal(options.name, 'conversation.view')
  assert.equal(options.id, 'pstack')
  assert.equal(options.order, 20)
  assert.equal(options.locale, 'pstack')
  assert.equal(options.label(), 'pstack.view.pstack')
  const injected = options.inject('parent-1')
  assert.deepEqual(Object.keys(injected), ['refresh'])
  assert.equal(typeof injected.refresh, 'function')
  assert.equal(typeof harness.state.registrations[0].component, 'function')
})

test('deactivation and session switches remove or restore the tab', () => {
  const scheduler = createScheduler()
  const plugin = loadClientFactory(createReactRuntime().react, scheduler)
  const harness = createHarness({ active: true })
  plugin.apply(harness.ctx)
  scheduler.flush()

  assert.equal(harness.state.registrations.length, 1)
  harness.setActive(false)
  scheduler.flush()
  assert.equal(harness.state.disposals.length, 1)
  assert.equal(harness.state.registrations[0].disposed, true)

  harness.setActive(true)
  scheduler.flush()
  assert.equal(harness.state.registrations.length, 2)

  harness.switchSession('session-b')
  scheduler.flush()
  assert.equal(harness.state.disposals.length, 2)
  assert.equal(harness.state.unsubscriptions, 1)

  harness.setActive(false)
  scheduler.flush()
  assert.equal(harness.state.registrations.length, 2)
  harness.switchSession('parent-1')
  scheduler.flush()
  assert.equal(harness.state.registrations.length, 2)
  assert.equal(harness.state.subscriptions, 2)
  assert.equal(harness.state.disposals.length, 2)
})

test('disposing the plugin cleans up the active view and subscriptions', () => {
  const scheduler = createScheduler()
  const plugin = loadClientFactory(createReactRuntime().react, scheduler)
  const harness = createHarness({ active: true })
  plugin.apply(harness.ctx)
  scheduler.flush()
  assert.equal(harness.state.registrations.length, 1)

  harness.dispose()
  assert.equal(harness.state.registrations[0].disposed, true)
  assert.equal(harness.state.activityListeners.size, 0)
  assert.equal(harness.state.currentListeners.size, 0)
})

test('slot changes wait for the session switch to settle', () => {
  const scheduler = createScheduler()
  const plugin = loadClientFactory(createReactRuntime().react, scheduler)
  const harness = createHarness({ active: true })
  plugin.apply(harness.ctx)

  assert.equal(harness.state.registrations.length, 0, 'nothing is registered synchronously during apply')
  scheduler.flush()
  assert.equal(harness.state.registrations.length, 1)

  harness.switchSession('session-b')
  assert.equal(harness.state.registrations[0].disposed, false, 'the outgoing View is not mutated inside the switch listener')
  scheduler.flush()
  assert.equal(harness.state.registrations[0].disposed, true)
})

test('renders the playbook view with real SessionListState rows, trace, and child data', async () => {
  const view = createViewHarness()
  const text = view.render(playbookFixture())
  await Promise.resolve()

  assert.match(text, /pstack execution/)
  assert.match(text, /Fix the auth bug/)
  assert.match(text, /research-child/)
  assert.match(text, /pstack_agent · comment-sicko/)
  assert.match(text, /1\.2k tokens/)
  assert.match(text, /590 tokens/)
  assert.match(text, /Run trace/)
  assert.match(text, /3 events/)
  assert.match(text, /poteto-mode/)
  assert.match(text, /architect/)
  assert.match(text, /research-child\s+· comment-sicko/)
  assert.match(text, /Playbook steps/)
  assert.match(text, /Verification gates/)
  assert.equal(view.refreshCalls.length, 1)
  assert.equal(view.refreshCalls[0], 'child-1')
})

test('verification gates use word boundaries and ignore unrelated todo words', () => {
  const view = createViewHarness()
  const text = view.render(playbookFixture())
  const gatesIndex = text.indexOf('Verification gates')
  assert.ok(gatesIndex >= 0)
  const gatesText = text.slice(gatesIndex, gatesIndex + 220)
  assert.match(gatesText, /2 \/ 2/)
  assert.doesNotMatch(gatesText, /Checkout the branch/)
})

test('a direct skill run skips playbook cards and shows its own trigger', () => {
  const view = createViewHarness()
  const text = view.render(directFixture())

  assert.match(text, /Direct skill run/)
  assert.match(text, /\/how/)
  assert.match(text, /Inspect the repo\s+· poteto-agent/)
  assert.match(text, /Explain this repo/)
  assert.match(text, /Run trace/)
  assert.doesNotMatch(text, /Playbook steps/)
  assert.doesNotMatch(text, /Verification gates/)
  assert.equal(view.refreshCalls.length, 0)
})

test('a finished child refreshes its projections once on completion', async () => {
  const view = createViewHarness()
  const running = view.render(playbookFixture({ childRunning: true, tokens: 1234 }))
  await Promise.resolve()
  assert.match(running, /1\.2k tokens/)
  assert.deepEqual(view.refreshCalls, ['child-1'])

  const finished = view.render(playbookFixture({ childRunning: false, tokens: 1500 }))
  await Promise.resolve()
  assert.match(finished, /1\.5k tokens/)
  assert.deepEqual(view.refreshCalls, ['child-1', 'child-1'])

  view.render(playbookFixture({ childRunning: false, tokens: 1500 }))
  await Promise.resolve()
  assert.deepEqual(view.refreshCalls, ['child-1', 'child-1'], 'unchanged state does not loop refreshes')
})

test('an old-format activity without trace still chooses the right mode', () => {
  const view = createViewHarness()
  const fixture = directFixture()
  fixture.projections.pstackActivity = { active: true, reason: 'slash:how' }
  const direct = view.render(fixture)
  assert.match(direct, /Direct skill run/)
  assert.match(direct, /\/how/)

  fixture.projections.pstackActivity = { active: true, reason: 'slash:poteto-mode' }
  const playbook = view.render(fixture)
  assert.match(playbook, /Playbook steps/)
})

test('DSH 0.4 layout fills the view and reaches under the composer without the removed overlay attribute', () => {
  const view = createViewHarness({ releaseVersion: '0.4.0-rc.2' })
  const tree = view.renderTree(playbookFixture())
  const root = tree
  assert.equal('data-conversation-composer-overlay' in root.props, false)
  assert.equal(root.props['data-pstack-root'], '')
  const style = root.props.style
  assert.equal(style.display, 'flex')
  assert.equal(style.flexDirection, 'column')
  assert.equal(style.flex, '1 1 0')
  assert.equal(style.minHeight, 0)
  assert.equal(style.zIndex, 1)
  assert.equal(style.isolation, 'isolate')
  assert.equal(style.marginBlock, '1px calc(-1 * var(--dsh-composer-height, 152px))')
  assert.equal(style.overflow, 'hidden')
  assert.equal('height' in style, false)
  const scroll = tree.children[0]
  assert.equal(scroll.props.style.overflow, 'auto')
  assert.equal(scroll.props.style.paddingBottom, 'calc(var(--dsh-composer-height, 152px) + 28px)')
})

test('DSH 0.2.2-0.3.x keeps the composer overlay opt-in and the full-height root', () => {
  for (const releaseVersion of ['0.2.2-rc.5', '0.2.3-alpha.4', '0.3.0-rc.4', '0.3.0-rc.5']) {
    const view = createViewHarness({ releaseVersion })
    const tree = view.renderTree(playbookFixture())
    const root = tree
    assert.equal(root.props['data-conversation-composer-overlay'], '', releaseVersion)
    assert.equal(root.props['data-pstack-root'], '', releaseVersion)
    const style = root.props.style
    assert.equal(style.height, '100%', releaseVersion)
    assert.equal(style.flex, undefined, releaseVersion)
    assert.equal(style.marginBlock, undefined, releaseVersion)
    assert.equal(style.zIndex, undefined, releaseVersion)
    const scroll = tree.children[0]
    assert.equal(scroll.props.style.paddingBottom, 'calc(var(--dsh-composer-height, 152px) + 28px)')
  }
})

test('the composer layout follows the boot release version', () => {
  const cases = [
    ['0.4.0-rc.2', false],
    ['0.4.0', false],
    ['0.4.9', false],
    ['0.5.0', false],
    ['1.0.0', false],
    [null, false],
    ['0.3.9', true],
    ['not-a-version', false]
  ]
  for (const [releaseVersion, legacy] of cases) {
    const view = createViewHarness({ releaseVersion })
    const root = view.renderTree(playbookFixture())
    assert.equal(root.props['data-conversation-composer-overlay'] !== undefined, legacy, String(releaseVersion))
    assert.equal(root.props.style.height === '100%', legacy, String(releaseVersion))
  }
})

test('client source declares both composer layout modes and reads the boot release', () => {
  assert.match(CLIENT_SOURCE, /__DSH_BOOT__/)
  assert.match(CLIENT_SOURCE, /data-conversation-composer-overlay/)
  assert.match(CLIENT_SOURCE, /marginBlock: '1px calc\(-1 \* var\(--dsh-composer-height, 152px\)\)'/)
  assert.match(CLIENT_SOURCE, /calc\(var\(--dsh-composer-height, 152px\) \+ 28px\)/)
})
