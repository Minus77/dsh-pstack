# Changelog

## 0.3.0 — 2026-12-07

### Changed

- **The pstack tab is now conditional.** It appears only after the conversation
  has used pstack: a direct `/poteto-mode` (or any pstack skill) prompt, the
  model loading a pstack skill with the `skill` tool, or a `pstack_agent` call.
  Sessions that never touch pstack keep their normal tab bar; switching between
  sessions adds or removes the tab accordingly.
- The tab reflects the started-but-no-steps state ("pstack 已启动") instead of
  claiming pstack never ran.

### Added

- Host-side `pstackActivity` session projection (`lib/projection.js`) that folds
  the durable log into `{ active, reason }`. It ignores synthetic user-role
  contexts, so the skill catalog quoting `/name` strings does not count as a
  pstack run. `stateVersion` is 2.
- `zod` dependency for the projection schema.

## 0.2.0 — 2026-12-07

### Added

- **pstack Conversation View tab**: a read-only execution view registered on
  the `conversation.view` slot. It renders the pstack phase rail, the playbook
  steps from the `todos` projection, the `pstack_agent` formation from
  `subagentCatalog`, and session data from `sessionStats`, `tokenUsage`,
  `contextPressure`, and `contextBreakdown`.
- Browser half shipped as plain ESM (`client.js`) through the `dsh.client`
  manifest; no build step, host-provided React.
- English and Chinese locale dictionaries for the tab.
- `docs/ui-tab.md` and screenshots (`docs/ui/pstack-tab*.png`) describing what
  the tab reads and what it deliberately does not show.

## 0.1.0 — 2026-12-07

First DeepSeek Harness port of pstack `0.15.51`
(`backnotprop/pstack` @ `bbbb41f4b3545c444bbe0ffb6d67b2129af06c76`).

### Added

- Host-level skill provider (`lib/index.js`) that publishes all 60 pstack skills
  to the DSH skill registry, with pstack's invocation flags mapped to DSH
  `modelInvocable` / `userInvocable`.
- `cordis.patch.yml` bundle layer: the skill provider, the `pstack_agent`
  delegation tool, and the `pstack-poteto-agent` / `pstack-comment-sicko` agent
  presets.
- `docs/harness/dsh.md`: the rewrite contract (tools, subagents, models, paths,
  session logs, Cursor-feature degradation, skip format, writing rules).
- DSH-adapted bodies for all 60 skills, 22 playbooks, 24 principles, and the 11
  guide chapters.
- `~/.agents/pstack-models.md` per-role model settings and a DSH-native
  `/setup-pstack`, including single-provider panel degradation rules.
- Verification tooling: `scripts/verify-skills.mjs`,
  `scripts/lint-no-cursor-terms.mjs`, `scripts/check-dsh-compat.mjs`, and
  `scripts/upstream-report.mjs`.
- Vendored upstream snapshot in `port/port-map.md` + `upstream.json`, and MIT
  credits for both upstream and this port in `NOTICE` / `LICENSE`.

### Invocation policy

- 19 hot skills are model-invocable: `unslop`, `how`, `why`, `architect`,
  `arena`, `swarm`, `interrogate`, `tdd`, `no-comments`, `technical-writing`,
  `benchmark-checklist`, `blast-radius`, `figure-it-out`, `show-me-your-work`,
  the four verification-skill generators, `statechart`, plus `setup-pstack`.
- The other 40 skills keep `disable-model-invocation: true` and load only through
  the user's `/name` gesture.

### Known limitations

- Web/Desktop profiles only (needs the agent-preset service).
- Cursor-only features (Automations, Bugbot, cloud agents, `/loop`,
  cursor-team-kit) degrade or skip per `docs/harness/dsh.md`.
- Upstream sync is report + manual rewrite.
