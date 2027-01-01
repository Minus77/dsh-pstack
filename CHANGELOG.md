# Changelog

## 0.5.0 — 2027-01-02

### Added

- **DSH 0.4.0-rc.2 support.** `engines.dsh` is now
  `^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4 || ^0.4.0-rc.2`; the
  compatibility gate and CI matrix cover `0.4.0-rc.2` alongside the four
  existing versions. The gate validates all 18 host and preset rows (the two
  `@deepseek-ai/dsh-agent-preset` rows through their default export's `Config`
  and `entryListProblem`), checks the client session, locale, module-loader and
  composer-overlay contracts per release, and prints passing notes even when a
  problem is found.
- **Version-aware composer overlay.** DSH 0.4.0 removed the
  `data-conversation-composer-overlay` opt-in. `client.js` now selects the
  layout from `window.__DSH_BOOT__.release.version`: 0.4+ renders a flex root
  (`flex: 1 1 0`, `min-height: 0`, `z-index: 1`, `isolation: isolate`,
  `margin-block: 1px calc(-1 * var(--dsh-composer-height, 152px))`) that
  reaches under the floating composer and stacks above the width handles;
  0.2.2–0.3.x keep `height: 100%` and the legacy attribute. Both modes reserve
  `--dsh-composer-height` plus 28px at the end of the scroll body. The root
  carries `data-pstack-root` for layout verification.
- **Real 0.4.0-rc.2 Web UI evidence.** The isolated Web UI harness now runs on
  all five supported versions: 0.4.0-rc.2 uses the new flex layout and the
  legacy versions keep the overlay attribute; every run passes tab visibility,
  playbook/direct rendering and session-switch checks with zero page errors and
  no version exemption. Raw summaries, layout measurements and screenshots are
  in `docs/audit/evidence/dsh-040.md`.

### Changed

- `lib/index.js`, `lib/projection.js` and `cordis.patch.yml` needed no code
  change for 0.4.0-rc.2: the skill provider, `pstackActivity` projection
  (`stateVersion: 3`), `tool-subagent` config and both agent presets already
  match the 0.4 contracts.
- Compatibility gate output now lists passing checks before failures; its row
  validation uses `module.Config ?? module.default?.Config` and reports rows
  with no schema instead of skipping them silently.
- README, guide, harness contract, UI notes and design record now describe the
  five-version range, the dual composer layout and the 0.4.0-rc.2 evidence. The
  real-UI limitation is updated: 0.2.3-alpha.4 now has a live UI run, and all
  five runs replay durable v4 logs written on 0.3.0-rc.4 without live model
  turns or new `pstack_agent` dispatch.
- Contract tests grew from 42 to 50, covering both composer layouts, the boot
  release switch, the modern root style, the updated version range and the new
  metadata.

## 0.4.0 — 2026-12-23

### Added

- **Multi-version DSH support.** `engines.dsh` is now
  `^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4`, tested against
  `0.2.2-rc.5`, `0.2.3-alpha.4`, `0.3.0-rc.4` and `0.3.0-rc.5`. The old range
  relied on DSH's `includePrerelease: true`; npm's default semver rejected it
  on 0.2.3-alpha.4 and the 0.3.0 release candidates.
- **Run trace in the pstack tab.** `pstackActivity` (`stateVersion: 3`) now
  folds a bounded trace of triggers, `skill` loads and `pstack_agent`
  delegations alongside the `active` gate. Entries carry the preset, a cleaned
  task label and the event timestamp, never prompts or skill bodies. The trace
  keeps the last 40 entries.
- **Direct skill mode.** `/how`, `/why` and other non-playbook runs show a
  "direct skill run" banner with the run trace and agent formation, instead of
  displaying `/poteto-mode` phases and waiting for playbook steps. A later
  `/poteto-mode` trigger switches the same session to the playbook view.
- **Contract tests and CI.** 42 Node tests cover the skill provider,
  `pstackActivity` folding, client visibility and rendering, and the supported
  DSH range. `npm run smoke:pack` packs the tarball, installs it in a scratch
  directory, and loads all 60 skills from the installed entry point. CI runs
  tests, verify, lint and the pack smoke on Node 22 and 24, then runs the
  compatibility gate separately on four DSH releases.

### Fixed

- **Client read the wrong DSH session contract.** The tab read `props.hooks`
  and `listSnapshot.items`, neither of which DSH delivers to a
  `conversation.view`: the slot renderer strips `hooks`, and `SessionListState`
  exposes `byId` rows keyed by `id`. The result was fallback parent titles,
  children that always looked finished, and child token counts stuck at `—`.
  The client now uses `useSessions`, top-level `refresh`, `byId`, `id` and
  `displayTitle`, and refreshes a child when it finishes.
- **Child roles and verification gates.** Child rows show the delegated preset
  (`pstack_agent · poteto-agent` / `comment-sicko`). Verification and ship
  keywords now use word boundaries, so `Checkout the branch` no longer counts
  as a verification gate.
- **Compatibility gate.** Replaced the hand-rolled `satisfies()` with `semver`
  under both npm and DSH (`includePrerelease: true`) rules, added checks for
  the client-session contract, and validated host rows as well as preset plugin
  rows against their installed schemas.
- **DSH 0.2.2 session-switch errors.** Registering or disposing the
  `conversation.view` entry synchronously inside the session-switch listener
  made DSH 0.2.2 refresh its Views over an outgoing binding that was still
  tracked. Entering or leaving a pstack session threw
  `uiConversation.binding: unknown session` as an uncaught page error. Slot
  reconciliation now waits one macrotask so the switch settles. The real Web UI
  reports zero page errors across blank, playbook, direct and back to blank on
  0.2.2-rc.5, 0.3.0-rc.4 and 0.3.0-rc.5.
- **Trace retention and verification scope.** The trace keeps the newest 40
  entries and drops the oldest; the card shows the current count without a
  separate marker for dropped entries. Agent labels are model-authored
  `description` text capped at 120 characters, not literal prompt fields. The
  0.2.2-rc.5 and 0.3.0-rc.5 Web runs replay durable logs written on
  0.3.0-rc.4; no live model turn ran on those runtimes. 0.2.3-alpha.4 has the
  compatibility-gate result only. All authors and reviewers share one provider
  route.

### Changed

- **Upstream sync.** Baseline moved from `bbbb41f` to `8dc8b6a`
  (`backnotprop/pstack`, still v0.15.51, 2026-12-21). Ported the useful ideas
  natively: `poteto-agent` names no model, model handling is harness-agnostic,
  old slugs migrate only to a detected same-family route after confirmation,
  the settings file explains how to pass `provider`, `model` and
  `reasoning_effort` together, and the Subagent authorization gate is
  documented. Hermes adapter content and Claude/Cursor model syntax are not
  vendored.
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
