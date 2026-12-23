# Port map

Upstream snapshot: `backnotprop/pstack` branch `main`, commit
`8dc8b6a4d148e04599f0f09ea5043e7a8f87a343` (2026-12-21, `plugin.json` 0.15.51).
The mirror is itself a sync of `cursor/plugins/pstack`.

## Excluded from the port

| Path | Reason |
|---|---|
| `automations/benny/` | Cursor Automations runtime; DSH has no equivalent |
| `docs/harness/claude-code.md` | other-harness adapter; replaced by `docs/harness/dsh.md` |
| `docs/harness/antigravity.md` | other-harness adapter; replaced by `docs/harness/dsh.md` |
| `docs/harness/hermes.md` | other-harness adapter; replaced by `docs/harness/dsh.md` |
| `mirror-assets/`, `docs/guide/images/`, `assets/` | binary/illustrative assets, not shipped |
| `.cursor-plugin/` | Cursor plugin manifest |
| `SYNC-LOG.md` | mirror sync log |
| `skills/statechart/scripts/test/` | 4.1 MB of upstream fixtures, not needed at runtime |

## Rewrite batches

All batches landed; `git log --oneline` carries one commit per row.
`git diff 6af0fe4..HEAD -- <path>` shows what a rewrite changed.

| Batch | Paths | Rewrite points |
|---|---|---|
| 4 | `skills/poteto-mode/` | Harness section, playbook spawn calls, PR-review triage |
| 5 | `skills/principle-*/` | tool names, subagent calls |
| 6 | investigation/writing skills | transcripts, `skill` loading, tool names |
| 7 | engineering/verification skills | tool names, `paths:` removal, script paths |
| 8 | delegation/meta skills, `agents/` | panel roles, personas, `pstack_agent` |
| 9 | `skills/setup-pstack/` | model detection, settings file |
| 10 | `docs/guide/` | install/setup/tool names |
| 9 | `skills/setup-pstack/`, `docs/harness/models-template.md` | model detection, settings file |
| 11 | `scripts/`, `port/` | report, compat, gates |

## Vendor snapshot

| Item | Value |
|---|---|
| commit | `8dc8b6a4d148e04599f0f09ea5043e7a8f87a343` |
| vendored markdown | 105 files / 4654 lines (skills, agents, docs/guide text) |
| skills / playbooks / principles / guide | 60 / 22 / 24 / 11 |
| `port/verify-exceptions.json` | known-broken upstream links until their rewrite batch; must be empty at v0.1.0 |

## Smoke results

| Date | Profile | Result |
|---|---|---|
| 2026-12-07 | temp `web` profile, DSH 0.2.2-rc.5 | bundle composes and boots with **no activation warnings**; `pstack-dsh-skills`, `tool-subagent-pstack`, both presets activate |
| 2026-12-07 | temp `headless` profile | skill provider activates; the agent-preset rows stay pending because `dsh-headless` has no `agentPresets` service, so `pstack_agent` is web/desktop-profile only (documented) |

## Final verification (2026-12-07)

```
npm run check
  ok: 60 skills, model-invocable=20, exceptions=0
  ok: no Cursor tokens in skills, agents, docs/guide
npm run compat
  ok DSH 0.2.2-rc.5 satisfies engines.dsh >=0.2.2-rc.5 <0.3.0
  ok provider lists 60 skills and loads every body
  ok: DSH compatibility checks passed
```

Final web-profile smoke: bundle with the rewritten tree boots with no activation
warnings; the provider lists 60 skills and the two presets plus `pstack_agent`
compose from the host layer.
