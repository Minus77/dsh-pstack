import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const CLIENT_SOURCE = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function loadClientFactory() {
  let loaded
  const fakeReact = {
    createElement: (...args) => args,
    useSyncExternalStore: () => undefined,
    useMemo: factory => factory(),
    useRef: value => ({ current: value }),
    useEffect: () => {}
  }
  const window = {
    __ModuleLoader__: {
      load(definition) {
        loaded = definition
      }
    }
  }
  vm.runInNewContext(CLIENT_SOURCE, { window }, { filename: 'client.js' })
  assert.ok(loaded, 'client registers with the DSH module loader')
  assert.equal(loaded.id, '@minus77/pstack-dsh')
  return loaded.factory(requireName => {
    assert.equal(requireName, 'react')
    return fakeReact
  })
}

function createHarness({ active = false } = {}) {
  const state = {
    active,
    currentSession: 'session-a',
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
    getSnapshot: () => ({ active: state.active, reason: state.active ? 'slash:how' : null }),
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
      list: {
        getSnapshot: () => ({ items: [], projectionsBySession: {} }),
        subscribe: () => () => {}
      },
      binding(sessionId) {
        if (sessionId !== 'session-a') return undefined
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
    emitCurrent() {
      for (const listener of [...state.currentListeners]) listener()
    },
    dispose() {
      for (const cleanup of state.effects) cleanup?.()
    }
  }
}

test('factory returns a plugin with the client services it needs', () => {
  const plugin = loadClientFactory()
  assert.deepEqual([...plugin.inject], ['slots', 'locale', 'sessions', 'uiSession'])
  assert.equal(typeof plugin.apply, 'function')
})

test('locale dictionaries cover the same keys in English and Chinese', () => {
  const plugin = loadClientFactory()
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
  const plugin = loadClientFactory()
  const harness = createHarness({ active: false })
  plugin.apply(harness.ctx)

  assert.equal(harness.state.registrations.length, 0)
  assert.equal(harness.state.subscriptions, 1, 'watches activity for the current session')

  harness.setActive(true)
  assert.equal(harness.state.registrations.length, 1)
  const [{ options }] = harness.state.registrations
  assert.equal(options.name, 'conversation.view')
  assert.equal(options.id, 'pstack')
  assert.equal(options.order, 20)
  assert.equal(options.locale, 'pstack')
  assert.equal(options.label(), 'pstack.view.pstack')
  const injected = options.inject()
  assert.equal(typeof injected.refresh, 'function')
  assert.equal(typeof injected.hooks.sessionsList.getSnapshot, 'function')
  assert.equal(typeof injected.hooks.sessionsList.subscribe, 'function')
  assert.equal(typeof harness.state.registrations[0].component, 'function')
})

test('deactivation and session switches remove or restore the tab', () => {
  const plugin = loadClientFactory()
  const harness = createHarness({ active: true })
  plugin.apply(harness.ctx)

  assert.equal(harness.state.registrations.length, 1)
  harness.setActive(false)
  assert.equal(harness.state.disposals.length, 1)
  assert.equal(harness.state.registrations[0].disposed, true)

  harness.setActive(true)
  assert.equal(harness.state.registrations.length, 2)

  harness.switchSession('session-b')
  assert.equal(harness.state.disposals.length, 2)
  assert.equal(harness.state.unsubscriptions, 1)

  harness.setActive(false)
  assert.equal(harness.state.registrations.length, 2)
  harness.switchSession('session-a')
  assert.equal(harness.state.registrations.length, 2)
  assert.equal(harness.state.subscriptions, 2)
  assert.equal(harness.state.disposals.length, 2)
})

test('disposing the plugin cleans up the active view and subscriptions', () => {
  const plugin = loadClientFactory()
  const harness = createHarness({ active: true })
  plugin.apply(harness.ctx)
  assert.equal(harness.state.registrations.length, 1)

  harness.dispose()
  assert.equal(harness.state.registrations[0].disposed, true)
  assert.equal(harness.state.activityListeners.size, 0)
  assert.equal(harness.state.currentListeners.size, 0)
})
