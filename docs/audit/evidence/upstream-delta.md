> **Historical audit snapshot (pre-sync).** This is the pre-sync analysis. Recommendations P1-1 through P1-3, P2-4 through P2-6 and P3-7 landed in commit `01b1048`; the stale install docs (P3-9) and the CHANGELOG entry (P3-8) landed in `7205df0`. Hermes content remains excluded. The report's `.verify` paths were working evidence; archived copies live in `docs/audit/evidence/`.

# Upstream delta audit: pstack `bbbb41f4` → `8dc8b6a` against the DSH port

Audit date: 2026-12-23. Repository: `<repo>`.
Upstream clone: `.upstream/pstack`, `origin/main` = `8dc8b6a4d148e04599f0f09ea5043e7a8f87a343`.
Baseline in `upstream.json`: `bbbb41f4b3545c444bbe0ffb6d67b2129af06c76` (2026-12-06, `plugin.json` 0.15.51).
No tracked file was modified by this audit; only this report was written under `.verify/audit/`.

## Result in one paragraph

Upstream's post-baseline work is one idea in three parts: stop pinning a Cursor model on the
`poteto-agent` persona so a spawn with no model falls back to the parent, make `setup-pstack` write
values the local subagent tool actually accepts, and add another harness adapter (Hermes Agent).
The DSH port already implements the core of all three in DSH terms: its `agents/poteto-agent.md`
has no `model:` line, its presets pin no model, `pstack_agent` omits all three route fields to
inherit the parent, and `setup-pstack` is already a DSH-native rewrite backed by
`list_subagent_models`. What is actually stale is the recorded baseline across provenance files,
one contradictory phrase (`explicit route per role`) in `skills/poteto-mode/SKILL.md:86`, and the
missing DSH runtime fact that per-role route choice is gated by DSH's Subagent model-selection
setting (off by default, recorded only in new sessions). Upstream's new generic rule "Pass a model
on every spawn" must **not** be copied into DSH. Upstream's new Hermes adapter must **not** be
vendored; it belongs in the excluded-adapters list alongside Claude Code and Antigravity.

## 1. Every upstream commit and what it means

Commands: `git -C .upstream/pstack log --oneline bbbb41f4..origin/main`;
`git -C .upstream/pstack diff --stat bbbb41f4..origin/main`.
Non-log, non-asset changes are only six files: `README.md`, `agents/poteto-agent.md`,
`docs/harness/antigravity.md`, `docs/harness/hermes.md` (new), `skills/poteto-mode/SKILL.md`,
`skills/setup-pstack/SKILL.md`. `plugin.json` is still `0.15.51`; no skill, playbook, principle or
guide chapter was added or removed (60 / 22 / 24 / 11 unchanged).

| Commit | Plain-language idea | DSH port status | Action |
|---|---|---|---|
| `26880a8` (PR #32, merge `16d937f`) | In Claude Code, the `Agent` tool takes a family alias and a separate effort, not Cursor slugs such as `claude-opus-5-5-high-fast`. `setup-pstack` gained a mapping section (`<model> <effort>`), reported detected model/effort pairs, rewrote old slugs, validated tool acceptance, and wrote a comment line telling the spawning chat how to pass a value. | Mostly superseded by `177a8c0`; DSH's `setup-pstack` is already DSH-native (provider/model + advertised effort token, no Claude syntax). | Port only the two generalized ideas: family preservation when migrating an old slug (P2-1) and a real-value pass rule in the written file (P2-2). Do not port Claude syntax. |
| `43ce07f` (PR #33, merge `1f8a7c9`) | Remove `model: claude-opus-5-5-xhigh-fast` from `agents/poteto-agent.md`. In Claude Code a frontmatter model beat the parent fallback and the slug was rejected; with no line, a spawn without a model uses `CLAUDE_CODE_SUBAGENT_MODEL`, then the parent's model. | **Already covered in DSH structurally.** `agents/poteto-agent.md` frontmatter has only `name` and `description`; `cordis.patch.yml` gives presets no model; a `pstack_agent` call with no route fields inherits the parent route in DSH 0.2.2-rc.5. | No edit to the persona. Keep it model-free; do not add any default model to the agent or presets. |
| `177a8c0` (follow-up commit after merge `1f8a7c9`) | Make model handling harness-agnostic. Outside Cursor, keep the family and effort, map a slug to the closest runnable model of its family, put the effort in the tool's own setting, drop what the tool cannot set, and use `inherit-parent` when the family cannot run. Generalized `setup-pstack`. Added a **Models** bullet to `poteto-mode` and dropped the stale "`poteto-agent` defaults to Opus 5.5" reason. Antigravity adapter updated. | Core is covered by DSH's Harness section and setup-pstack rewrite. Two gaps remain: DSH's old-slug migration always collapses to `inherit-parent` (no same-family attempt), and DSH's written file has no comment for real values. | Apply P2-1 and P2-2, plus wording fixes P1-2 and P1-3. Do **not** port "Pass a model on every spawn" (see §5). |
| `e040eac` (PR #34, merge `232729d`) | Add `docs/harness/hermes.md`: Hermes tool/subagent/model/path mappings, one-skill install, Cursor-only skip line, and the note that Hermes has no per-call model, so roles run on the parent model and panels must be called single-model; it also notes `~/.agents/pstack-models.md` is the existing other-harness path read manually. | Not applicable to a DSH-only port; replaced by `docs/harness/dsh.md`. Useful confirmation that DSH's path choice and parent-fallback/single-model disclosure match an independently authored harness adapter. | Exclude from vendoring and record `docs/harness/hermes.md` as excluded (P1-1). No Hermes content in DSH skills/docs. |
| `b504150` | README mirror header/Install section mention Hermes Agent and `hermes skills install`; mirror header SVGs add Hermes. | DSH `README.md` / `README_en.md` are rewritten storefronts, not the mirror. | Do not port. Only baseline attribution lines change (P1-1). |
| `7e29861`, sync-log commits `f9979ee` … `8dc8b6a` (incl. `a86b33b`, `f115ac9`, `c195e41` …) | Mirror sync log and README community-fix line. Upstream source stayed `cursor/plugins/pstack` `0.15.51` @ `aa9d1df`; no new upstream skill changes; #25 not cut down, #18 draft; mirror merged #32/#33/#34. | No content to port. Confirms there are no other upstream pstack changes in this range. | Update only the baseline record. |

The mirror's only substantive `README.md` text change is the community-fix bullet now saying model
names work in any harness (#32, #33); the upstream pstack README below `mirror:end` did not change.

## 2. Exact gaps and stale claims in the requested DSH files

### 2.1 Baseline/provenance is stale (mechanical, but currently wrong in six places)

- `upstream.json:4-8` still names `bbbb41f…` / `2026-12-06` / fetched 2026-12-07. `baseVersion`
  `0.15.51` is still correct and must **not** be changed.
- `port/port-map.md:3-4,40` still names `bbbb41f4…` and 2026-12-06. Its excluded-adapters table
  (`:12-13`) lists `claude-code.md` and `antigravity.md` only; upstream now has a third other-harness
  adapter, `docs/harness/hermes.md`, and nothing records its exclusion.
- `README.md:27,243` and `README_en.md:27,280-281` pin the provenance to `bbbb41f` (v0.15.51).
- `NOTICE:14-15` names commit `bbbb41f4…` and date 2026-12-06.
- `docs/design.md:59,316,372` has the same live baseline/exclusion claims (`:325` and `:383` are
  historical batch/decision rows; keep history or annotate, do not silently rewrite it).
- `CHANGELOG.md` has no entry for the upstream sync yet.

Verified: `node scripts/upstream-report.mjs --upstream .upstream/pstack --ref origin/main --base 8dc8b6a4d148e04599f0f09ea5043e7a8f87a343` prints baseline `8dc8b6a (0.15.51)`, compared `8dc8b6a`, `changed: 0 file(s)`. With current `upstream.json` it reports five changed files: `skills/poteto-mode/SKILL.md`, `skills/setup-pstack/SKILL.md`, `agents/poteto-agent.md`, and excluded `docs/harness/antigravity.md` + `docs/harness/hermes.md`.

### 2.2 Contradictory wording: `skills/poteto-mode/SKILL.md:86` "an explicit route per role"

Current: "Give file pointers, not inlined context, and an explicit route per role, worktree workers
included." Later in the same paragraph the same skill says to omit all three route fields for `inherit-parent`
(`:86`), and `:109` repeats "omit all three to inherit." Upstream
#33's own direction is that a spawn without a named model falls back to the parent; upstream's
generic "pass a model on every spawn" is a Cursor/harness-tool instruction that does not fit DSH's
all-inherit default or its omit-three-fields semantics. "Explicit route per role" reads as "always
pass fields", which is the exact opposite of the DSH default. Suggested DSH-native replacement in
P1-2 below.

### 2.3 DSH runtime gap: per-role routes are gated by the Subagent model-selection setting

This is not an upstream code change, but upstream's new "routes per role / parent fallback"
direction makes it important that the port's wording is true. Facts in the pinned runtime
(`0.2.2-rc.5`, the bundle's minimum engine):

- `@deepseek-ai/dsh-tool-subagent/README.md:77,79` (installed at
  `.verify/runtimes/0.2.2-rc.5/node_modules/@deepseek-ai/dsh-tool-subagent/`): the Host's
  model-selection preference is sampled at Agent creation; when enabled, its exact route list is
  recorded in each fresh top-level Session and inherited by children; later setting edits affect
  only new Sessions. Without a recorded Session policy, discovery and explicit selection permit
  only the parent Agent's current effective provider/model and its supported efforts. Omitting all
  three fields preserves configured child defaults; a call supplies `provider` and `model`
  together, and an effort-only call rejects before route lookup or child creation.
- `src/model-selection-settings.ts:45-48`: `enabled` defaults `false`, `allowedModels` defaults `[]`.
- `src/list-models.ts:47-56`: no recorded policy means the only discovered route is the parent's
  current route (`parentAgentOptionsForDelegation`); with a policy, only the policy's routes are
  listed (and a provider/model query returns only the authorized model(s)).
- `src/model-selection.ts:107-149`: choosing any other provider/model without a recorded policy
  throws `child LLM route "…" is not allowed for this Session`; omitted effort on an explicit pair
  uses the selected model's default.
- The shipped Web/Desktop standard preset mounts `subagent` with
  `modelSelection: true` and `modelDiscovery: true`
  (`@deepseek-ai/dsh-web-app/presets/standard.patch.yml:99-105`), so `list_subagent_models` exists
  in a standard web session. The bundle's own `cordis.patch.yml` deliberately sets only
  `modelSelection: true` on `pstack_agent`, not `modelDiscovery` (a second discovery owner in the
  same scope fails to register per README `:77`).

Consequences for the port's current wording:

- `skills/setup-pstack/SKILL.md:14-23` says `list_subagent_models` is the dependable source and
  returns provider/model pairs and advertised efforts; true, but with the default setting it
  returns only the parent's route. It never tells the user how to authorize another route.
- `skills/setup-pstack/SKILL.md:75-88` says "When the session has only one provider route" and
  "With one provider route"; a session can expose multiple providers yet return only one route
  because the setting is off or no policy was recorded. The degradation behavior it applies is
  right; the stated cause is too narrow.
- `skills/poteto-mode/SKILL.md:96`, `docs/harness/dsh.md:106-118`,
  `docs/harness/models-template.md:30-47`, `docs/guide/01-setup.md:28-38`,
  `README.md:181,227`, `README_en.md:198-201,253-254` repeat "one provider route / single
  provider". The same wording appears in `skills/arena/SKILL.md:34-35`, `skills/swarm/SKILL.md:22`,
  `skills/interrogate/SKILL.md:20`, `skills/no-prose/SKILL.md:39`,
  `skills/show-me-your-work/SKILL.md:66`, `skills/poteto-mode/playbooks/eval.md:21`,
  `skills/poteto-mode/playbooks/feature.md:12`, `docs/guide/04-design.md:23`,
  `docs/guide/07-overnight.md:66`.
- The literal skip line `Skipped in DSH: cross-vendor judge (only one provider route).` is a fixed
  token repeated across skills, guides and README. Do **not** change that string in this pass;
  change the surrounding explanation to "one authorized route returned by
  `list_subagent_models`" (including setting off), and keep the token intact unless a separate
  global rename is done.

Suggested DSH-native guidance to add where routes are detected/written (P1-3): "In DSH,
`list_subagent_models` returns only the routes the Host authorizes for this session. The Subagent
model-selection setting is off by default, so a session with no recorded policy returns only the
parent's current route. To offer other routes, turn on **Allow agents to choose models for
Subagents** in **Settings → Plugins → Subagent**, select the routes, and start a new session (the
policy is recorded at session creation)." Under the pinned `0.2.2-rc.5` runtime there is no
`defaultModel` setting; do not document one. (A second tree under `.verify/audit/_dsh-src` reflects
a newer DSH lifecycle with `defaultModel` and live settings; it does not match the engine range
this bundle declares, so these recommendations follow `.verify/runtimes/0.2.2-rc.5`.)

### 2.4 `skills/setup-pstack/SKILL.md` vs upstream origin/main

- Migration (`:37-39`): "A model slug from an earlier harness (for example a value ending in
  `-xhigh`, `-high`, `-fast`, or `-low`) is an old model name. Replace it with `inherit-parent`
  unless the user names a current route." Upstream now asks to preserve family and effort by
  mapping an old slug to the closest runnable model of its family when one exists, falling back to
  `inherit-parent` only when the family cannot run (`origin/main:skills/setup-pstack/SKILL.md`
  §"Model values outside Cursor" and step 2). DSH's safer no-guess rule should stay, but it can
  first look for a same-family route in `list_subagent_models` and offer it; see P2-1. Also the
  heuristic should not classify a route that `list_subagent_models` just returned as an old slug
  merely because its id ends in `-high`, `-low`, or `-fast`.
- Written file (`:95-109`): the template has only two comments (role header and inherit-parent).
  Upstream #32/#33 added a third comment line telling the spawning chat how to pass a real value.
  DSH should add its own: real values are `<provider>/<model>` plus an optional advertised effort
  token, passed as `provider`, `model`, and `reasoning_effort` together. See P2-2.
- Detection/validation (`:14-23`, `:114-118`): already DSH-native and aligned in substance with
  upstream's "a real value passes when the tool accepts its model and effort". Add the DSH pair
  rule (`provider` + `model` together, effort only with both, omit all three to inherit) so a chat
  does not try an effort-only call, which DSH rejects.
- Upstream's Claude-only `<model> <effort>` syntax and aliases (`opus`, `fable`, `gemini`) do not
  apply. No change other than the authorization guidance above.

### 2.5 The other requested files

- `agents/poteto-agent.md`: no gap. Frontmatter has no `model:`, body already uses the DSH preset
  name and `pstack_agent`; upstream #33's behavior is already the DSH behavior. Do not copy
  upstream's `generalPurpose` wording back. No edit required.
- `README.md` / `README_en.md`: only the attribution lines are stale; per-role model config claims
  (`:39` etc.) remain true, default `inherit-parent` remains true, and neither says "always pass a
  model". Adjust the single-provider wording per §2.3. Leave Hermes out of the DSH feature list.
- `port/port-map.md`: baseline/exclusion gaps as in §2.1; otherwise smoke/final verification
  sections are historical records and stay.
- `upstream.json`: proposed replacement in §4.

## 3. Other recent poteto ideas beyond pstack

- **Inside the upstream repo:** nothing beyond pstack was added or changed in this range. The
  mirror's top-level directory is the pstack mirror (`README.md`, `SYNC-LOG.md`, `MIRROR.md`,
  mirror assets, pstack skills/docs). The only substantive post-baseline commits are #32/#33/#34
  above plus sync logs. GitHub API `repos/cursor/plugins/commits?path=pstack` returned latest
  `aa9d1df` (2026-12-04) — the same 0.15.51 source the mirror sync log cites through 2026-12-21;
  `repos/backnotprop/pstack/commits` latest is `8dc8b6a` (2026-12-21). No new issue/PR content is
  citable beyond the sync log's own notes (#25 not cut down, #18 draft).
- **Poteto public writing:** README links her X article
  <https://x.com/poteto/article/2094457600259842065?lang=en> ("Pstack Blog"). On 2026-12-23 both
  the X page and a text proxy returned a login/JS wall or "Something went wrong"; its content is
  not citable and was not used. Her GitHub profile API (`api.github.com/users/poteto`) shows
  `name: lauren`, bio "Software Engineer @xai-org & @react compiler core team", X handle `poteto`,
  no blog URL; public events around 2026-12-19..22 are oxc/react work, not new pstack or
  methodology writing.
- **Older adjacent repos (citable, but not recent relative to this delta):**
  <https://github.com/poteto/brainmaxxing> (README fetched; last pushed 2026-02-27) is a persistent
  markdown memory vault with `reflect` / `ruminate` / `meditate` learning-loop skills plus
  `plan` / `review`; <https://github.com/poteto/how> (2026-04-14) is the standalone `/how` skill
  already represented as `skills/how`; <https://github.com/poteto/noodle> (2026-03-19) is a Go
  skill-orchestration tool. **Not selected for this sync:** none is upstream pstack, none changed
  in the audited window, and importing a memory vault would expand the port's scope. Speculative
  only: brainmaxxing's vault idea could later inform a DSH-native memory convention, but DSH
  already ships `reflect` and this port should not add it now.

## 4. Proposed updated `upstream.json`

```json
{
  "repo": "https://github.com/backnotprop/pstack.git",
  "branch": "main",
  "baseCommit": "8dc8b6a4d148e04599f0f09ea5043e7a8f87a343",
  "baseVersion": "0.15.51",
  "baseDate": "2026-12-21",
  "upstream": "https://github.com/cursor/plugins/tree/main/pstack",
  "fetchedAt": "2026-12-23"
}
```

`baseVersion` stays `0.15.51` (verified at `origin/main:plugin.json`); `baseDate` is the commit
date 2026-12-21; `fetchedAt` is the audit date. With this baseline,
`node scripts/upstream-report.mjs --upstream .upstream/pstack --ref origin/main` should print
`changed: 0 file(s)`.

## 5. Prioritized change list (target files + suggested wording)

### P1 — do before calling the sync done

1. **Sync baseline provenance and record the Hermes exclusion.**
   - `upstream.json`: replace with §4.
   - `port/port-map.md:3-4,40`: commit `8dc8b6a4d148e04599f0f09ea5043e7a8f87a343`, date
     `2026-12-21`, `plugin.json` `0.15.51`; after `:13` add
     `| \`docs/harness/hermes.md\` | other-harness adapter; replaced by \`docs/harness/dsh.md\` |`.
   - `README.md:27,243`: `@ \`8dc8b6a\`` and `(v0.15.51，2026-12-21)`.
   - `README_en.md:27,280-281`: `@ \`8dc8b6a\`` and `(v0.15.51, 2026-12-21)`.
   - `NOTICE:14-15`: commit `8dc8b6a4d148e04599f0f09ea5043e7a8f87a343`, version
     `0.15.51 (2026-12-21)`.
   - `docs/design.md:59,316,372`: update live baseline and add `docs/harness/hermes.md` to the
     excluded-adapter row; leave historical rows `:325,:383` unless you want a dated note.
   - `CHANGELOG.md` (`## Unreleased` → `### Changed`): add a short entry.
2. **Fix the route-defaulting wording in `skills/poteto-mode/SKILL.md:86`.**
   Replace "Give file pointers, not inlined context, and an explicit route per role, worktree
   workers included." with: "Give file pointers, not inlined context, and each role's route from
   the settings file, worktree workers included. Pass that route as `provider`, `model`, and
   (when the line carries one) `reasoning_effort` only when the role's line names a real route;
   for `inherit-parent` or `auto`, or when the file or line is missing, omit all three so the
   child inherits the session route. No pstack preset pins a model." Keep the rest of the
   paragraph and the follow-on bullets, including the explicit-route exception and fallback
   order.
3. **Document the DSH authorization gate where model routes are configured.**
   - `skills/setup-pstack/SKILL.md` step 1 (after `:21-23`): add: "In DSH, `list_subagent_models`
     returns only the routes the Host authorizes for this session. The Subagent model-selection
     setting is off by default, so a session with no recorded policy returns only the parent's
     current route. To offer other routes, tell the user to turn on **Allow agents to choose
     models for Subagents** in **Settings → Plugins → Subagent**, select the routes, and start a
     new session (the policy is recorded when a session is created)."
   - `skills/setup-pstack/SKILL.md:75-88`: change "When the session has only one provider route" /
     "With one provider route" to "When `list_subagent_models` returns only one route" / "With one
     authorized route" and note that this includes the default setting being off. Keep the fixed
     skip token unchanged.
   - `skills/poteto-mode/SKILL.md:96`: change "One provider route makes every role
     `inherit-parent`" to "A single route returned by `list_subagent_models` (including when
     DSH's Subagent model-selection setting is off) makes every role `inherit-parent`"; keep the
     two-route restoration sentence and add "start a new session after authorizing routes". Keep
     `Discover what the session mounts with list_subagent_models.`
   - `docs/harness/dsh.md:106-118`: add the same one-sentence authorization note; change the two
     degradation bullets to "One authorized route" / "Two or more authorized routes including a
     non-parent vendor". Keep the literal skip line.
   - `docs/harness/models-template.md:30-47`: same wording; in "Discover routes" state that the
     setting defaults off and a new session picks up changes.
   - `docs/guide/01-setup.md:28-38`: explain how to enable the setting and rerun `/setup-pstack`
     in a new session; replace "one provider route" with "one returned/authorized route".
   - `README.md:181,227` and `README_en.md:198-201,253-254`: use "only one authorized route
     (including while Subagent model selection is off)" and mention the Settings path once.
   - Optional consistency pass (same terminology, do not alter the skip token):
     `skills/arena/SKILL.md:34-35`, `skills/swarm/SKILL.md:22`,
     `skills/interrogate/SKILL.md:20`, `skills/no-prose/SKILL.md:39`,
     `skills/show-me-your-work/SKILL.md:66`, `skills/poteto-mode/playbooks/eval.md:21`,
     `skills/poteto-mode/playbooks/feature.md:12`, `docs/guide/04-design.md:23`,
     `docs/guide/07-overnight.md:66`.

### P2 — DSH-native parity with the generalized upstream model rules

4. **Preserve the family when migrating an old slug in `skills/setup-pstack/SKILL.md:35-44`.**
   Use first-class detection before calling something "old": "A value is an old harness slug only
   when it is not `inherit-parent`, `auto`, or a route returned by `list_subagent_models` (for
   example an old slug ending in `-xhigh`, `-high`, `-fast`, or `-low`). If a detected route has
   the same model family, offer that `<provider>/<model>` at the effort its advertised ladder
   supports for the old token, and write it only if the user confirms. If no detected route has
   that family, write `inherit-parent` and say why. Never guess a provider or model id."
   Keep the rest of the migrations (`auto` → `inherit-parent`, `# budget: unlimited` → `large`,
   pre-`# defaults: 3` file → defaults).
5. **Add the real-route comment to the written settings files.**
   In `skills/setup-pstack/SKILL.md:95-109` (and mirror in `docs/harness/dsh.md:90-104` and
   `docs/harness/models-template.md:14-28`), add one comment line after the inherit-parent
   comment, e.g. `# A real value is \`<provider>/<model>\` plus an optional advertised effort
   token; pass \`provider\`, \`model\`, and \`reasoning_effort\` together on \`pstack_agent\`.`
   This is the DSH translation of the comment line upstream #32/#33 added for the spawning chat.
6. **State the DSH pair rule explicitly.**
   In `skills/setup-pstack/SKILL.md:114-118` and `docs/harness/dsh.md:109-110`: "`provider` and
   `model` are supplied together; `reasoning_effort` is valid only with both. Omit all three for
   `inherit-parent`." This matches DSH's rejection of effort-only calls and prevents a future
   chat from passing an effort alone.

### P3 — polish / housekeeping

7. **Consistent omit-all-three phrasing.** `skills/show-me-your-work/SKILL.md:66` says "passing
   the `provider` and `model` …; omit both". Change to "`provider`, `model`, and any advertised
   `reasoning_effort` …; omit all three". Other skills already say omit `provider`, `model`, and
   `reasoning_effort`.
8. **CHANGELOG entry** for the upstream sync and doc wording changes (no runtime code change).
9. **Pre-existing drift, not caused by this upstream range (flag only):** README tag examples
   still say `#v0.3.3` (`README.md:97,185`, `README_en.md:104`) while `package.json` is `0.3.4`;
   `docs/guide/01-setup.md` still describes a `/path/to/pstack-dsh`/`v0.1.0` install with "no npm
   release", unlike the published-package README. Fix separately so this sync diff stays focused.

## 6. What should not be ported

- `agents/poteto-agent.md`'s removed model line, or any replacement default model in the persona
  or presets. `43ce07f` is a deletion for a reason; DSH already satisfies it.
- Upstream's generic "Pass a model on every spawn" / "always pass a model" as a DSH rule. It is
  not in any DSH file today and would contradict DSH's all-`inherit-parent` defaults and the
  `omit provider, model, and reasoning_effort` contract. DSH-native translation: pass the role's
  route fields only when its settings line names a route; otherwise omit all three. This still
  satisfies upstream #33's parent-fallback behavior.
- Claude Code's `<model> <effort>` value syntax and aliases (`opus`, `fable`, `gemini`), Cursor
  slugs, and upstream's hard-coded default model names (`claude-opus-5-5-*`,
  `claude-fable-5-2-high`, `gemini-4-neon-xhigh`). DSH values stay `<provider>/<model>` plus an
  effort token advertised by `list_subagent_models`.
- `docs/harness/hermes.md`, `docs/harness/antigravity.md`, `docs/harness/claude-code.md`, the
  Hermes README header/Install block and `mirror-assets/*.svg`. Other-harness adapters are
  excluded and replaced by `docs/harness/dsh.md`; add Hermes to the exclusion record only.
- `SYNC-LOG.md`, `.cursor-plugin/`, `automations/benny/`, `MIRROR.md`, and the mirror's
  community-fix prose. DSH's README/guide are its own storefront.
- Upstream's `auto` as the recommended spelling. DSH keeps `inherit-parent` and may keep honoring
  legacy `auto` lines during migration.
- Upstream's `plugin.json` version bump: there is none; do not change `baseVersion`.

## 7. Evidence and commands

- Upstream log/diff: `git -C .upstream/pstack log --oneline bbbb41f4..origin/main` (33 commits,
  including listed ones); `git -C .upstream/pstack diff --name-status bbbb41f4..origin/main`
  returns `README.md`, `SYNC-LOG.md`, `agents/poteto-agent.md`,
  `docs/harness/antigravity.md`, `docs/harness/hermes.md` (A),
  `mirror-assets/header-{dark,light}.svg`, `skills/poteto-mode/SKILL.md`,
  `skills/setup-pstack/SKILL.md`.
- Commit details: `43ce07f` removes `model: claude-opus-5-5-xhigh-fast`; `26880a8` adds Claude
  value mapping; `177a8c0` generalizes it and adds the Models bullet; `e040eac` adds Hermes doc;
  `b504150` updates README/header. `origin/main:plugin.json` version `0.15.51`.
- Upstream current setup-pstack text: `git -C .upstream/pstack show origin/main:skills/setup-pstack/SKILL.md`
  (§"Model values outside Cursor" lines 16-27, step 1 line 31, step 2 line 47, step 4 line 63,
  step 5 line 89 and the written-file comment line 94).
- Upstream current poteto-mode Harness/Models: `git -C .upstream/pstack show origin/main:skills/poteto-mode/SKILL.md`
  (Harness bullets, Models bullet says "Pass a model on every spawn" and "When your harness can't
  run a model of that family, use the parent's model and say so.").
- DSH runtime (target 0.2.2-rc.5):
  `.verify/runtimes/0.2.2-rc.5/node_modules/@deepseek-ai/dsh-tool-subagent/README.md:77,79`,
  `src/model-selection-settings.ts:45-48`, `src/list-models.ts:47-56`,
  `src/model-selection.ts:107-149`, and
  `.verify/runtimes/0.2.2-rc.5/node_modules/@deepseek-ai/dsh-web-app/presets/standard.patch.yml:99-105`.
  The newer source snapshot at `.verify/audit/_dsh-src` has a different Host setting shape
  (`defaultModel`, live volatile settings, retired policy event) and must not be used to word
  behavior for the pinned engine range.
- Upstream report before/after baseline:
  `node scripts/upstream-report.mjs --upstream .upstream/pstack --ref origin/main` → five changed
  files at current `upstream.json`; with `--base 8dc8b6a4d148e04599f0f09ea5043e7a8f87a343` →
  `changed: 0 file(s)`.
- Public-source checks (GitHub API and README fetches on 2026-12-23):
  `api.github.com/repos/cursor/plugins/commits?path=pstack` latest `aa9d1df` (2026-12-04);
  `api.github.com/repos/backnotprop/pstack/commits` latest `8dc8b6a` (2026-12-21);
  `api.github.com/users/poteto/repos?sort=updated` and READMEs for `poteto/brainmaxxing`,
  `poteto/how`, `poteto/noodle`; X article fetch blocked by login/JS wall.
