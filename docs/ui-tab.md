# The pstack tab

Installing the bundle adds one Conversation View to every started Session:

```
对话 | 轨迹 | pstack | …
```

The tab is read-only. It renders the pstack execution state of that Session
from projections the Host already publishes; it owns no Host service, writes no
session state, and never calls a model.

![pstack tab with an active playbook](screenshots/03-tab.png)

*Screenshot: demo data, captured while the view was under development.*

## When it appears

The tab is hidden until the conversation it would describe has used pstack. A
Host projection (`pstackActivity`) folds the durable log for three signals:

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
![visible after /poteto-mode](screenshots/02-appears.png)

The English UI follows the DSH locale:

![English UI](screenshots/04-english.png)

## What it shows

| Region | Source | Meaning |
|---|---|---|
| Phase rail | derived from `todos` | Trigger → Playbook → Execute → Verify → Ship; the active phase is the phase of the current todo. Completed phases get a check. |
| Playbook steps | `todos` projection | The steps `/poteto-mode` copies into the todo list, with progress and the current step. |
| Agent formation | `subagentCatalog` + session list | This conversation plus `pstack_agent` children: role label, running state, output tokens. |
| Verification gates | `todos` projection | Todo items whose text names verification (test, review, benchmark, prove, …), with their state. |
| Metrics bar | `sessionStats`, `tokenUsage`, `contextPressure`, `contextBreakdown` | Context occupancy, input/output tokens, turns/steps, model time, tool time. |

Child token counts come from each child Session's `tokenUsage` projection; the
view refreshes a child's projections once when the child first appears in the
catalog.

## Empty state

Before `/poteto-mode` runs, the rail is neutral, the steps card explains how to
start, and the formation shows only this conversation. The metrics bar shows
dashes or zeros rather than invented values.

![pstack tab after /poteto-mode](screenshots/02-appears.png)

## Behaviour

- **Per Session.** The tab reads the Session it is rendered for; switching
  Sessions switches the data. View selection is persisted by the Conversation
  shell like any other View.
- **Read-only.** No button writes state. There is nothing to configure.
- **No new token cost.** The browser half registers no prompt section and no
  model-facing tool; the catalog and request prefix are unchanged.
- **Locale.** English and Chinese labels are registered through the Client
  locale service and follow the active UI language.
- **Composer overlay.** The view elects `data-conversation-composer-overlay` and
  reserves `--dsh-composer-height`, so the floating composer never covers the
  last card.

## Known limitations

- **No skill-load projection yet.** The tab shows the playbook and delegation
  state, not which skill the model loaded on each step. DSH publishes no
  skill-load projection; adding one is a Host-side follow-up (v0.3).
- **Child metrics need a projection read.** A freshly spawned child shows its
  row immediately but its token count can lag one refresh cycle.
- **One tab per Session, no aggregate page.** There is no cross-session
  dashboard; open the Session whose run you want to inspect.
- **No cost in currency.** DSH does not expose a price table to the client, so
  the tab reports tokens and wall time, not money.
