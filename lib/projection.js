/**
 * Host-side `pstackActivity` projection.
 *
 * The browser tab is only useful once a conversation actually runs pstack, so
 * the tab is hidden until this unit flips true for that Session. It folds the
 * durable log once and never flips back: a Session that used pstack stays a
 * pstack Session for its whole life.
 *
 * Signals, in the order they usually arrive:
 *   1. a `user/message` carrying a pstack slash command (`/poteto-mode`, `/how`, …);
 *   2. a `skill` tool call whose `name` is one of this package's skills;
 *   3. a `pstack_agent` tool call.
 *
 * The wire view is exactly the fold state, which keeps the client contract to
 * two booleans and lets the registry's `Object.is` check suppress unchanged
 * events.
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

/** The skill name passed to a `skill` tool call, when it is a pstack skill. */
function pstackSkillInToolCall(data, names) {
  if (!data || data.name !== 'skill') return null
  let args
  try {
    args = typeof data.arguments === 'string' ? JSON.parse(data.arguments) : data.arguments
  } catch {
    return null
  }
  const skillName = args && typeof args === 'object' ? args.name : undefined
  return typeof skillName === 'string' && names.has(skillName) ? skillName : null
}

const activitySchema = z.object({
  active: z.boolean(),
  reason: z.string().nullable()
}).strict()

/**
 * Build the projection definition over the given skill names.
 * @param names - this package's skill names.
 * @returns a ProjectionDefinition for `ctx.sessionProjections.register`.
 */
export function createPstackActivityDefinition(names) {
  return {
    key: PSTACK_ACTIVITY_KEY,
    // Bump whenever the fold semantics change: persisted checkpoints key on it.
    stateVersion: 2,
    stateSchema: activitySchema,
    init: () => ({ active: false, reason: null }),
    apply: (state, event) => {
      if (state.active) return state
      if (event.type === 'tool/call') {
        if (event.data?.name === 'pstack_agent') return { active: true, reason: 'pstack_agent' }
        const skillName = pstackSkillInToolCall(event.data, names)
        if (skillName !== null) return { active: true, reason: `skill:${skillName}` }
        return state
      }
      if (event.type === 'user/message') {
        // Only a direct human prompt counts: synthetic contexts (skill catalog,
        // injected skill bodies, file notices) quote `/name` strings too.
        const message = event.data
        if (!message || message.source?.kind !== 'user') return state
        const command = leadingSlashCommandIn(message.content, names)
        if (command !== null) return { active: true, reason: `slash:${command}` }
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
