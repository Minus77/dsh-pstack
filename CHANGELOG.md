# Changelog

## Unreleased

### Changed

- Docs and storefront copy now open with the provenance: pstack is poteto's
  (Lauren Tan, 土豆姐) AI engineering methodology ported to DeepSeek Harness.
  Both READMEs gained an intro paragraph on where the methodology comes from,
  and the `package.json` description plus both locale `meta.description`
  values now carry the same opening line, so the plugin market, the npm page
  and Settings → Plugins all say it in one glance. No code, skills or tab
  behaviour changed.

## 0.3.4 — 2026-12-09

### Changed

- Plugin metadata is bilingual now. `package.json` carries one Chinese sentence
  followed by its English counterpart, so the plugin market's installed-row
  fallback shows both languages, and `locale/zh.json` / `locale/en.json` declare
  `meta.title` and `meta.description` so Settings → Plugins shows the copy in
  the interface language instead of the English package description.
- The description still names what the plugin is: 60 skills, 22 playbooks,
  24 principles, `pstack_agent` delegation, per-role models, and the conditional
  execution-view tab.

## 0.3.3 — 2026-12-09

### Fixed

- `pstack_agent` no longer fails before the child agent starts. Both presets
  mounted `@deepseek-ai/dsh-tool-fs-search` and `@deepseek-ai/dsh-tool-todo`
  without `config`, and DSH 0.2.2-rc.5 treats `sampleOverCapGlobResults` and
  `allowParallelInProgress` as required, so every delegation died with
  `tool-fs-search: invalid config` / `tool-todo: invalid config`. The presets
  now pass the same values dsh's own presets use (`false` and `true`).
- `npm run compat` now validates every preset plugin row against that package's
  Schemastery `Config` from the installed DSH. A preset that omits a required
  field fails the gate instead of the first `pstack_agent` call.

## 0.3.2 — 2026-12-09

### Changed

- Published to npm as `@minus77/pstack-dsh`: dropped `private: true`, added the
  `license` and `keywords` fields, and pointed both READMEs at the package name
  for a plugin-manager install.
- The install docs no longer describe the bundle as private-only: they name the
  scoped package and keep the GitHub tag as the bypass for direct installs
  (`github:Minus77/dsh-pstack#v0.3.2`).
- Listed in the DSH plugin market index, so the plugin is installable and
  searchable from Plugins → Discover.

## 0.3.1 — 2026-12-08

### Changed

- Documentation rewritten in the style of the sibling
  [prompt-optimizer](https://github.com/Minus77/dsh-prompt-optimize): bilingual
  entry (**中文** / English), numbered effect screenshots under
  `docs/screenshots/`, feature and install tables, and a screenshot walkthrough
  of the conditional tab.
- `README.en.md` renamed to `README_en.md` to match the bilingual naming used by
  the other DSH plugins in this account; both READMEs link to each other.
- Screenshots now served from `raw.githubusercontent.com` so they render on
  GitHub and in package previews; `docs/screenshots.json` lists them.
- Real-state screenshots added: a plain conversation without the tab, the tab
  after `/poteto-mode`, and the English UI in both states. The running view is
  labelled as demo data.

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
