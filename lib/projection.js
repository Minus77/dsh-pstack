/**
 * Host-side `pstackActivity` projection.
 *
 * The browser tab is only useful once a conversation actually runs pstack, so
 * `active` stays false until the first signal and never flips back. The same
 * fold records a bounded trace of what happened: each trigger, each skill the
 * model loaded, and each delegation. The view stays small and deterministic so
 * persisted checkpoints can replay it and the wire payload remains tiny.
 *
 * Signals, in the order they usually arrive:
 *   1. a `user/message` carrying a pstack slash command (`/poteto-mode`, `/how`, …);
 *   2. a `skill` tool call whose `name` is one of this package's skills;
 *   3. a `pstack_agent` tool call.
 *
 * The wire view is exactly the fold state. Unrelated events return the same
 * object reference, which lets the registry's `Object.is` check suppress
 * unchanged events.
 *
 * @module pstack-dsh/projection
 */

import { readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

/** Projection key the browser half reads. */
export const PSTACK_ACTIVITY_KEY = 'pstackActivity'

const SKILLS_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'skills')
const LEADING_SLASH = /^\s*\/([a-z0-9]+(?:-[a-z0-9]+)*)(?=$|[\s,.;:!?])/
/** Trace entries kept per Session; older entries drop off the front. */
export const MAX_TRACE_ENTRIES = 40
const MAX_AGENT_LABEL = 120
const MAX_PRESET_LENGTH = 64
const DEFAULT_AGENT_PRESET = 'pstack-poteto-agent'

/** Read this package's skill directory names once; empty on a broken install. */
async function readSkillNames() {
  try {
    const entries = await readdir(SKILLS_ROOT, { withFileTypes: true })
    return new Set(entries.filter(entry => entry.isDirectory()).map(entry => entry.name))
  } catch {
    return new Set()
  }
}

/** Collect every string inside an event payload (content blocks vary by route). */
function collectStrings(value, out, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return out
  if (typeof value === 'string') {
    out.push(value)
    return out
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out, depth + 1)
    return out
  }
  if (typeof value === 'object') {
    for (const item of Object.values(value)) collectStrings(item, out, depth + 1)
  }
  return out
}

/** The pstack slash command a human prompt starts with, or null. */
function leadingSlashCommandIn(content, names) {
  if (names.size === 0) return null
  for (const text of collectStrings(content, [])) {
    if (text.trim() === '') continue
    const match = LEADING_SLASH.exec(text)
    if (match !== null && names.has(match[1])) return match[1]
  }
  return null
}

/** Parse tool-call arguments whether the runtime stored JSON text or an object. */
function readToolArguments(data) {
  if (!data) return undefined
  let args
  try {
    args = typeof data.arguments === 'string' ? JSON.parse(data.arguments) : data.arguments
  } catch {
    return null
  }
  return args
}

/** The skill name passed to a `skill` tool call, when it is a pstack skill. */
function pstackSkillInToolCall(data, names) {
  if (!data || data.name !== 'skill') return null
  const args = readToolArguments(data)
  const skillName = args && typeof args === 'object' ? args.name : undefined
  return typeof skillName === 'string' && names.has(skillName) ? skillName : null
}

/** Collapse display text to one bounded line; never store prompts or bodies. */
function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null
  const text = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  return text === '' ? null : text.slice(0, maxLength)
}

/** Event time in epoch milliseconds, when the durable log provides one. */
function eventTime(event) {
  return typeof event?.time === 'number' && Number.isFinite(event.time) ? event.time : null
}

const traceEntrySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('trigger'),
    name: z.string().min(1),
    at: z.number().nullable()
  }).strict(),
  z.object({
    kind: z.literal('skill'),
    name: z.string().min(1),
    at: z.number().nullable()
  }).strict(),
  z.object({
    kind: z.literal('agent'),
    label: z.string().min(1).nullable(),
    preset: z.string().min(1),
    at: z.number().nullable()
  }).strict()
])

const activitySchema = z.object({
  active: z.boolean(),
  reason: z.string().nullable(),
  trace: z.array(traceEntrySchema).max(MAX_TRACE_ENTRIES)
}).strict()

/**
 * Build the projection definition over the given skill names.
 * @param names - this package's skill names.
 * @returns a ProjectionDefinition for `ctx.sessionProjections.register`.
 */
export function createPstackActivityDefinition(names) {
  const append = (state, reason, entry) => {
    if (state.trace.length >= MAX_TRACE_ENTRIES) return state
    return {
      active: true,
      reason: state.reason ?? reason,
      trace: [...state.trace, entry]
    }
  }

  return {
    key: PSTACK_ACTIVITY_KEY,
    // Bump whenever the fold semantics change: persisted checkpoints key on it.
    stateVersion: 3,
    stateSchema: activitySchema,
    init: () => ({ active: false, reason: null, trace: [] }),
    apply: (state, event) => {
      const at = eventTime(event)
      if (event.type === 'tool/call') {
        if (event.data?.name === 'pstack_agent') {
          const args = readToolArguments(event.data)
          const record = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
          const preset = cleanText(record.agent_preset, MAX_PRESET_LENGTH) ?? DEFAULT_AGENT_PRESET
          const label = cleanText(record.description, MAX_AGENT_LABEL)
          return append(state, 'pstack_agent', { kind: 'agent', label, preset, at })
        }
        const skillName = pstackSkillInToolCall(event.data, names)
        if (skillName !== null) return append(state, `skill:${skillName}`, { kind: 'skill', name: skillName, at })
        return state
      }
      if (event.type === 'user/message') {
        // Only a direct human prompt counts: synthetic contexts (skill catalog,
        // injected skill bodies, file notices) quote `/name` strings too.
        const message = event.data
        if (!message || message.source?.kind !== 'user') return state
        const command = leadingSlashCommandIn(message.content, names)
        if (command !== null) return append(state, `slash:${command}`, { kind: 'trigger', name: command, at })
        return state
      }
      return state
    },
    wire: {
      viewSchema: activitySchema,
      view: state => state,
      summary: false
    }
  }
}

/**
 * Register the unit on the projection registry.
 * @param registry - `ctx.sessionProjections`.
 * @returns the registration handle.
 */
export async function registerPstackActivity(registry) {
  const names = await readSkillNames()
  return registry.register(createPstackActivityDefinition(names))
}
