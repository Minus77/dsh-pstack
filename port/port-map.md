# Port map

Upstream snapshot: `backnotprop/pstack` branch `main`, commit
`bbbb41f4b3545c444bbe0ffb6d67b2129af06c76` (2026-12-06, `plugin.json` 0.15.51).
The mirror is itself a sync of `cursor/plugins/pstack`.

## Excluded from the port

| Path | Reason |
|---|---|
| `automations/benny/` | Cursor Automations runtime; DSH has no equivalent |
| `docs/harness/claude-code.md` | other-harness adapter; replaced by `docs/harness/dsh.md` |
| `docs/harness/antigravity.md` | other-harness adapter; replaced by `docs/harness/dsh.md` |
| `mirror-assets/`, `docs/guide/images/`, `assets/` | binary/illustrative assets, not shipped |
| `.cursor-plugin/` | Cursor plugin manifest |
| `SYNC-LOG.md` | mirror sync log |
| `skills/statechart/scripts/test/` | 4.1 MB of upstream fixtures, not needed at runtime |

## Rewrite batches

The table is filled as each batch lands. `git diff vendor-batch..HEAD -- <path>`
shows what the rewrite changed.

| Batch | Paths | Rewrite points |
|---|---|---|
| 4 | `skills/poteto-mode/` | Harness section, playbook spawn calls, PR-review triage |
| 5 | `skills/principle-*/` | tool names, subagent calls |
| 6 | investigation/writing skills | transcripts, `skill` loading, tool names |
| 7 | engineering/verification skills | tool names, `paths:` removal, script paths |
| 8 | delegation/meta skills, `agents/` | panel roles, personas, `pstack_agent` |
| 9 | `skills/setup-pstack/` | model detection, settings file |
| 10 | `docs/guide/` | install/setup/tool names |

## Vendor snapshot

| Item | Value |
|---|---|
| commit | `bbbb41f4b3545c444bbe0ffb6d67b2129af06c76` |
| vendored markdown | 105 files / 4654 lines (skills, agents, docs/guide text) |
| skills / playbooks / principles / guide | 60 / 22 / 24 / 11 |
| `port/verify-exceptions.json` | known-broken upstream links until their rewrite batch; must be empty at v0.1.0 |

## Smoke results

| Date | Profile | Result |
|---|---|---|
| 2026-12-07 | temp `web` profile, DSH 0.2.2-rc.5 | bundle composes and boots with **no activation warnings**; `pstack-dsh-skills`, `tool-subagent-pstack`, both presets activate |
| 2026-12-07 | temp `headless` profile | skill provider activates; the agent-preset rows stay pending because `dsh-headless` has no `agentPresets` service, so `pstack_agent` is web/desktop-profile only (documented) |
