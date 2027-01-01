# The pstack tab

Installing the bundle adds one Conversation View to every started Session that
has used pstack:

```
对话 | 轨迹 | pstack | …
```

The tab is read-only. It renders the pstack execution state of that Session
from projections the Host already publishes; it owns no Host service, writes no
session state, and never calls a model.

![pstack tab with an active playbook](screenshots/03-tab.png)

*Screenshot: an isolated DSH 0.3.0-rc.4 run against this repository. Real 0.4.0-rc.2 captures are in [the 0.4 evidence report](./audit/evidence/dsh-040.md).*

## When it appears

The tab is hidden until the conversation it would describe has used pstack. A
Host projection (`pstackActivity`, `stateVersion: 3`) folds the durable log for
three signals:

1. a direct human prompt that starts with a pstack slash command
   (`/poteto-mode`, `/how`, `/why`, …);
2. a `skill` tool call naming one of this package's skills;
3. a `pstack_agent` tool call.

Synthetic contexts (skill catalogs, injected skill bodies, runtime notices) are
ignored, so a session that merely contains the words "pstack" or a slash-like
path does not light up. Once true the flag stays true for that Session, so the
tab survives reloads and session switches.

The browser registers the `conversation.view` entry lazily: it is added while
the main-view Session reports `pstackActivity.active` and removed otherwise.
Switching to a conversation that never used pstack therefore removes the tab;
switching back restores it.

![hidden on a plain session](screenshots/01-hidden.png)
![visible after /how, showing a direct skill run](screenshots/02-appears.png)

The English execution view follows the DSH locale:

![English UI](screenshots/04-english.png)

## The run trace

`pstackActivity` keeps two things: the boolean gate and a bounded `trace` of
what happened. Each entry is one of three shapes:

| Entry | When it is added | Fields |
|---|---|---|
| `trigger` | A direct human prompt starts with a known pstack slash command | `kind`, `name`, `at` |
| `skill` | A `skill` tool call names one of this package's skills | `kind`, `name`, `at` |
| `agent` | A `pstack_agent` tool call is recorded | `kind`, `label`, `preset`, `at` |

`name` is the slash-command or skill name. `label` is the `description`
argument cleaned to one line and capped at 120 characters. `preset` is the
called `agent_preset`, or `pstack-poteto-agent` when the call omits it. `at` is
the durable event time in epoch milliseconds, or `null` when the log provides
none. Prompts, child names, tool bodies and model reasoning are never copied
into the projection.

The fold keeps the newest 40 entries and drops the oldest once full. The trace
card shows the current entry count; it does not display how many older entries
were dropped. `reason` stays the first signal that activates the session.
Unrelated events return the same state reference, so the projection registry
suppresses unchanged wire updates. Changing the fold semantics bumps
`stateVersion`; DSH replays persisted sessions under the new version.

## Playbook view and direct skill runs

The tab shows one of two modes from the trace:

- **Playbook**: the trace contains a `/poteto-mode` trigger, or an older
  persisted state has `reason: "slash:poteto-mode"`. The phase rail, playbook
  steps and verification gates appear below the metrics.
- **Direct skill run**: any other activation, such as `/how`, a bare `skill`
  load or a `pstack_agent` call. A banner shows the command that started the
  run. Only the run trace and agent formation appear; playbook phases and
  verification gates stay hidden because no playbook started.

A later `/poteto-mode` message in the same session switches the view to the
playbook mode while the earlier trace entries remain.

| Region | Source | Meaning |
|---|---|---|
| Phase rail | derived from `todos` | Trigger → Playbook → Execute → Verify → Ship; the active phase is the phase of the current todo. Completed phases get a check. |
| Playbook steps | `todos` projection | The steps `/poteto-mode` copies into the todo list, with progress and the current step. DSH clears `todos` on the next `turn/start`, so this is the current turn's checklist. |
| Run trace | `pstackActivity.trace` | Triggers, loaded skills and delegations in order, each with its recorded time. |
| Agent formation | `subagentCatalog` + session list | This conversation plus its `pstack_agent` children: real session titles, running state, preset role and output tokens. |
| Verification gates | `todos` projection | Todo items whose text names verification, testing, review or benchmarking as whole words, with their state. |
| Metrics bar | `sessionStats`, `tokenUsage`, `contextPressure`, `contextBreakdown` | Context occupancy, input/output tokens, turns/steps, model time, tool time. |

Playbook phases are inferred from todo text, not from a stored playbook id.
English keywords use word boundaries, so `Checkout the branch` is not a
verification gate while `Run tests` and `Review the diff` are.

## Agent data

The tab reads the session list through the standard `useSessions` hook and
keys rows by `id` from `byId`:

- Parent title: `displayTitle || title`, falling back to "this conversation".
- Child title and state: the catalog entry supplies the task label; the session
  list supplies the real title, `running` and the child id.
- Child role: the catalog's `agentPreset`/`preset` when present, otherwise the
  preset recorded for the same label in the run trace. The row shows
  `pstack_agent · poteto-agent` or `pstack_agent · comment-sicko`.
- Child tokens: `projectionsBySession[id].values.tokenUsage.outputTokens`.

The view calls the top-level `refresh(sessionId)` prop when a child first
appears and again when it transitions from running to finished. A failed
refresh is ignored; the view never loops refreshes for an unchanged child.
Token counts therefore appear when the child finishes instead of waiting for a
manual tab switch.

## Empty state

Before `/poteto-mode` writes todos, the playbook rail is still present, the
steps card explains that it is waiting for steps, and the run trace records the
trigger and any delegations that already happened. A direct skill run shows its
own banner instead. Metrics show dashes or zeros rather than invented values.

## Behaviour

- **Per Session.** The tab reads the Session it is rendered for; switching
  Sessions switches the data. View selection is persisted by the Conversation
  shell like any other View.
- **Read-only.** No button writes state. There is nothing to configure.
- **No new token cost.** The browser half registers no prompt section and no
  model-facing tool; the catalog and request prefix are unchanged.
- **Locale.** English and Chinese labels are registered through the Client
  locale service and follow the active UI language.
- **Composer overlay.** On DSH 0.4.0+ the view is an ordinary flex item of the
  Conversation view area (`flex: 1 1 0`, `min-height: 0`, `z-index: 1`,
  `margin-block: 1px calc(-1 * var(--dsh-composer-height, 152px))`) that
  reaches under the floating composer and stacks above the width handles;
  DSH 0.4.0 removed the `data-conversation-composer-overlay` opt-in. On DSH
  0.2.2 through 0.3.x the root keeps `height: 100%` and that legacy attribute.
  The client chooses between the two from
  `window.__DSH_BOOT__.release.version` (0.4 and later use the flex layout) and
  marks the root with `data-pstack-root`. Both modes reserve
  `--dsh-composer-height` plus 28px at the bottom of the scroll body, so the
  floating composer does not cover the last card at the end of the scroll.
- **DSH compatibility.** The browser half uses `useSessions`, top-level
  `useProjection`, `useSession`, `sessionId` and `refresh`, all present from
  DSH 0.2.2-rc.5 through 0.4.0-rc.2. `scripts/check-dsh-compat.mjs` checks the
  client-session, locale, module-loader and composer-overlay contracts for the
  installed release, validates all 18 host/preset rows and runs across the five
  tested versions in CI. Tab registration and disposal wait one macrotask
  after a session switch, because DSH 0.2.2's View refresh runs synchronously
  over an outgoing binding that is still tracked; the short delay removes the
  `unknown session` page error on enter and leave transitions.

## Known limitations

- **Trace scope.** Only pstack signals are recorded. Trigger names, bundle
  skill names, agent presets, task labels and timestamps are kept; the `prompt`
  field, raw child names, tool bodies and reasoning stay out. Agent labels are
  model-authored `description` text flattened and capped at 120 characters, so
  they are session-visible metadata, not an anonymity guarantee. Only the
  newest 40 entries are kept.
- **Cross-version UI evidence.** All five supported versions ran the real Web
  UI harness (0.4.0-rc.2 plus 0.2.2-rc.5, 0.2.3-alpha.4, 0.3.0-rc.4 and
  0.3.0-rc.5). Each replays durable v4 logs written on 0.3.0-rc.4; no live
  model turn or `pstack_agent` dispatch ran on these runtimes. 0.4.0-rc.2 uses
  the flex layout and the older versions keep the legacy overlay attribute;
  all report zero page errors. Raw summaries and screenshots are in
  [the 0.4 evidence report](./audit/evidence/dsh-040.md). All authors and
  reviewers share one provider route.
- **Child metrics are best effort.** A child's tokens refresh on first sight
  and on completion. If that projection read fails, the row keeps its previous
  value until the next catalog or running-state change.
- **Steps are todo-derived.** DSH has no playbook-id projection. Steps and
  gates come from the current `todos`, which DSH clears on the next
  `turn/start`; a child completion starts a new turn and may clear the previous
  checklist. In direct-skill mode, todos are not shown as playbook steps.
- **One tab per Session, no aggregate page.** There is no cross-session
  dashboard; open the Session whose run you want to inspect.
- **No cost in currency.** DSH does not expose a price table to the client, so
  the tab reports tokens and wall time, not money.
