# pstack-dsh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Workers never run git; the lead commits and pushes each batch.

**Goal:** Port poteto's pstack (60 skills, 22 playbooks, 24 principles) to a DSH-native bundle `@minus77/pstack-dsh`, pushed to `github.com/Minus77/pstack-dsh` in 12 batches.

**Architecture:** A host-level skill provider registers pstack's `skills/` tree on `ctx.skills`; a host-level `pstack_agent` tool selects one of two agent presets (`pstack-poteto-agent`, `pstack-comment-sicko`); skill bodies are rewritten against the contract in `docs/harness/dsh.md`; lint/verify/compat scripts gate every batch.

**Tech Stack:** Node ≥22 ESM, `yaml@^2`, DSH `0.2.2-rc.5` bundle format (`dsh.bundle.patch`), no build step.

**Spec:** `docs/design.md` (approved 2026-12-07). The spec is the binding authority; this plan argues from it.

## Global Constraints

- Upstream snapshot: `backnotprop/pstack` branch `main`, commit `bbbb41f4b3545c444bbe0ffb6d67b2129af06c76` (v0.15.51, 2026-12-06).
- Package name `@minus77/pstack-dsh`, `private: true`, `engines.dsh: ">=0.2.2-rc.5 <0.3.0"`, `engines.node: ">=22"`. No npm publish.
- Content counts: 60 skills, 22 playbooks, 24 principles, 11 guide chapters, 2 agent personas.
- Invocation: remove `disable-model-invocation` from exactly 19 named skills; keep it on 40; `setup-pstack` never had it.
- Skill bodies stay English and must not contain Cursor tokens (`~/.cursor`, `subagent_type`, `AskQuestion`, `TodoWrite`, `Task(`, `claude-<family>-`, `gemini-<n>`, `Bugbot`, `/loop`, `control-ui`, `deslop`, `~/.claude`). Provenance docs are allowlisted.
- Exact DSH call vocabulary: `read`, `write`, `edit`, `glob`, `grep`, `bash`, `todo_write`, `ask_user_question`, `skill`, `pstack_agent`, `subagent`, `send_message`, `list_agents`, `schedule_create`, `web_fetch`, `git worktree`.
- Commit messages: English Conventional Commits. Every batch pushes to `main` immediately.
- Workers never run `git` writes; the lead is the only committer/pusher.
- Gate command per batch: `npm run check` (runs verify + lint; compat/upstream report in batch 11).

## Review Focus

1. **Residual Cursor instruction in rewritten bodies** — a body that still tells the model to write `~/.cursor/rules` or pass `subagent_type` will be followed literally. Lint catches tokens; a reviewer must read every rewritten file's diff.
2. **Nested skill loading path** — after rewriting, "load the unslop skill" must work for both hot (via `skill` tool) and cold (via `read <base>/../unslop/SKILL.md`) skills; a wrong path silently loses the instruction.
3. **Canonical YAML edge cases** — `description: >-` folded scalars and quoted strings containing `:` must survive the provider's parser (assert with `make-bot-ui` and `maintain-formal-verification-skill`).
4. **Invocation drift** — exactly 19 skills model-invocable, 40 user-only; verify asserts the sets by name.
5. **Preset/tool config shape** — `pstack_agent` must default to `pstack-poteto-agent` and allow `pstack-comment-sicko`; a typo leaves the model with a broken preset enum.

---

### Task 1: Scaffold bundle and gates

**Files:**
- Create: `package.json`, `cordis.patch.yml`, `lib/index.js`, `.gitignore`, `NOTICE`, `README.md` (stub), `scripts/verify-skills.mjs`, `scripts/lint-no-cursor-terms.mjs`, `port/lint-allowlist.json`, `port/port-map.md` (stub), `upstream.json`
- Modify: `LICENSE` (add Lauren Tan copyright line above Lewis Wu), `docs/design.md` (already present)

**Interfaces:**
- `lib/index.js` exports `name`, `inject = ['skills']`, `apply(ctx)`; registers provider `{ name, list(options), get(candidate, options) }` returning `{name, description, whenToUse?, invocation:{modelInvocable,userInvocable}, source:'custom', provider:'pstack-dsh', rank:550, locator, path}`.
- `scripts/verify-skills.mjs [--expect N]` exits 0 when N skills parse and pass assertions.
- `scripts/lint-no-cursor-terms.mjs` exits non-zero listing offenders; reads `port/lint-allowlist.json` (array of repo-relative prefixes).

**Steps:**

- [ ] Write `package.json` with the exact name/engines/deps/dsh/scripts fields from `docs/design.md` §5.2.
- [ ] Write `cordis.patch.yml` with the three insert groups from §5.3: provider row `pstack-dsh-skills`, tool row `tool-subagent-pstack` (`provider: spawn`, `toolName: pstack_agent`, `modelSelection: true`, `agentPreset: pstack-poteto-agent`, `allowedAgentPresets: [pstack-poteto-agent, pstack-comment-sicko]`, `maxDepth: 1`), and two `@deepseek-ai/dsh-agent-preset` rows with the plugin lists in §5.5.
- [ ] Write `lib/index.js` implementing the provider (scan `<pkg>/skills/<dir>/SKILL.md`, parse frontmatter with `yaml`, map invocation booleans, throw on name/dir mismatch).
- [ ] Write `verify-skills.mjs`: import `lib/index.js`, fake `ctx.skills.registerProvider`, list all, assert name==dir, description non-empty, body non-empty, `resourceBase.kind==='directory'`, all relative markdown links resolve; assert invocation sets from `docs/design.md` §5.7; `--expect` defaults to 0.
- [ ] Write `lint-no-cursor-terms.mjs`: token list from Global Constraints, scan `skills/`, `docs/guide/`, `docs/harness/`, skip allowlist prefixes; print `file:line: token`.
- [ ] Write `port/lint-allowlist.json` initially listing `docs/`, `NOTICE`, `README`, `CHANGELOG` (to be shrunk); `upstream.json` with `{repo, baseCommit, baseVersion, fetchedAt}`; `port/port-map.md` stub.
- [ ] Run: `node --check lib/index.js && node scripts/verify-skills.mjs --expect 0 && node scripts/lint-no-cursor-terms.mjs`.
- [ ] Validate the YAML parses and every plugin/package name in `cordis.patch.yml` resolves from `$DSH_INSTALL_DIR`.
- [ ] Smoke (best effort, temp home): `DSH_HOME=$(mktemp -d) ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" "$DSH_INSTALL_DIR/lib/bin.js" plugin --profile smoke add "$PWD"` then dump-config and grep for `pstack_agent`, `pstack-poteto-agent`, `pstack-comment-sicko`. If the CLI path fails, record it in `port/port-map.md` and rely on static + in-process assertions; do not touch the user's desktop profile.
- [ ] Commit `chore: scaffold @minus77/pstack-dsh bundle` and push `main`.

### Task 2: Vendor upstream snapshot

**Files:**
- Create: `skills/**`, `docs/guide/**`, `agents/**` copied verbatim; `upstream.json` finalized; `port/port-map.md` file inventory

**Steps:**

- [ ] Copy from the pinned checkout (`/tmp/pstack-scan/repo` or a fresh `git archive` of `bbbb41f`): `skills/`, `docs/guide/*.md`, `agents/`; exclude `automations/`, `mirror-assets/`, `docs/guide/images/`, `docs/harness/`, `.cursor-plugin/`, `SYNC-LOG.md`, `assets/`.
- [ ] Remove `skills/statechart/scripts/test/` (4.1MB fixtures).
- [ ] Assert: `find . -name '*.md'` under the copied subset = 164 minus the 2 excluded harness docs minus SYNC-LOG = 161; total skill files = 60 dirs; playbooks 22; principles 24; guide 11.
- [ ] Run `node scripts/verify-skills.mjs --expect 60` and lint with allowlist covering the freshly vendored tree.
- [ ] Commit `vendor: import pstack bbbb41f (v0.15.51)` and push.

### Task 3: Harness adaptation contract

**Files:**
- Create: `docs/harness/dsh.md` (full mapping from `docs/design.md` §6 plus the loading rules, model settings, transcript access, skip rule, and writing rules)

**Steps:**

- [ ] Write the contract: tool table, subagent table (`pstack_agent` default + `agent_preset`), model settings file, DSH paths, transcript recipe with `zstd -dc`, Cursor-only → DSH equivalents, `Skipped in DSH:` format, "read `../<name>/SKILL.md` for cold skills" rule.
- [ ] Self-check against `docs/design.md` §6 line by line; add the 19 hot / 40 cold lists.
- [ ] Commit `docs: add DSH harness adaptation contract` and push.

### Task 4: Rewrite entry mode and playbooks

**Files:** `skills/poteto-mode/SKILL.md`, `skills/poteto-mode/worker.md`, `skills/poteto-mode/playbooks/*.md` (22), `skills/poteto-mode/references/bugbot-triage.md`

**Steps:**

- [ ] Apply the Task 3 contract; replace the Harness section with the DSH version; route all `Task` spawns to `pstack_agent`; rename Bugbot triage to PR-review-thread triage via `gh`.
- [ ] `node scripts/lint-no-cursor-terms.mjs` clean for this scope; `node scripts/verify-skills.mjs --expect 60`.
- [ ] Commit `refactor(skills): DSH-adapt entry mode and playbooks` and push.

### Task 5: Rewrite principles

**Files:** `skills/principle-*/SKILL.md` (24)

**Steps:**

- [ ] Apply the contract; keep the principle text and its "apply when" logic; tool references become DSH names; invocation key stays.
- [ ] Lint clean; commit `refactor(skills): DSH-adapt the 24 principles`; push.

### Task 6: Rewrite investigation and writing skills

**Files:** `how`, `why`, `teach`, `recall`, `ketchup`, `ketchup-video`, `in-your-own-words`, `sharpen`, `reframe`, `bro`, `poteto-help`, `automate-me`, `reflect`, `unslop`, `technical-writing`, `no-prose` (SKILL.md + their `references/`)

**Steps:**

- [ ] Apply contract; `recall`/`reflect`/`automate-me` transcript recipe uses the DSH session path + `zstd -dc`; `poteto-help` skill map points at DSH names.
- [ ] Lint clean; commit `refactor(skills): DSH-adapt investigation and writing skills`; push.

### Task 7: Rewrite engineering and verification skills

**Files:** `architect`, `blast-radius`, `tdd`, `correct`, `benchmark-checklist`, `typescript-best-practices`, `create-verification-skill`, `maintain-verification-skill`, `create-formal-verification-skill`, `maintain-formal-verification-skill`, `statechart`, `show-me-your-work` (SKILL.md + references + scripts docs)
- Remove `disable-model-invocation` from the 12 hot ones in this set; keep for `correct`.

**Steps:**

- [ ] Apply contract; `paths:` frontmatter removed; `statechart` keeps TLA+/Lean instructions, script paths stay relative.
- [ ] Lint clean; commit `refactor(skills): DSH-adapt engineering and verification skills`; push.

### Task 8: Rewrite delegation and meta skills

**Files:** `arena`, `swarm`, `interrogate`, `figure-it-out`, `make-bot-ui`, `automate-me` references, `agents/poteto-agent.md`, `agents/comment-sicko.md`
- Remove `disable-model-invocation` from `arena`, `swarm`, `interrogate`, `figure-it-out`; keep for `make-bot-ui`.

**Steps:**

- [ ] Apply contract: panel roles map to `inherit-parent` + degradation rules; `pstack_agent` for poteto-agent/comment-sicko; personas DSH-ized.
- [ ] Lint clean; commit `refactor(skills): DSH-adapt delegation and meta skills`; push.

### Task 9: Model settings and setup-pstack

**Files:** `skills/setup-pstack/SKILL.md`, `docs/harness/models-template.md`

**Steps:**

- [ ] Minimal replacement per `docs/design.md` §5.8: `list_subagent_models` detection, `~/.agents/pstack-models.md`, keep migration/validation logic.
- [ ] Commit `feat: DSH model settings and setup-pstack`; push.

### Task 10: Rewrite the guide

**Files:** `docs/guide/*.md` (11)

**Steps:**

- [ ] Apply contract; links to `agents/` and `skills/` stay relative; install/setup chapters point at the DSH bundle.
- [ ] Lint clean; commit `docs: adapt the guide to DSH`; push.

### Task 11: Upstream report, compat check, allowlist empty

**Files:** `scripts/upstream-report.mjs`, `scripts/check-dsh-compat.mjs`, `port/lint-allowlist.json` (empty except provenance), `port/port-map.md` finalized

**Steps:**

- [ ] `upstream-report.mjs`: shallow-fetch upstream at `upstream.json.baseCommit`, diff file list/contents against a checked-out mirror, print changed files grouped by owned batch; never auto-rewrite.
- [ ] `check-dsh-compat.mjs`: assert DSH version satisfies engines; resolve `@deepseek-ai/dsh-skill` and assert provider interface markers; mount `lib/index.js` into the real registry when resolvable.
- [ ] Empty the allowlist; run `npm run check`; commit `feat(scripts): upstream report and DSH compat check`; push.

### Task 12: README, NOTICE, release

**Files:** `README.md`, `README.en.md`, `NOTICE`, `CHANGELOG.md`, `docs/design.md` status

**Steps:**

- [ ] Bilingual README: what it is, credits (Lauren Tan, backnotprop mirror), install via local dir and `github:Minus77/pstack-dsh#v0.1.0`, the 19/40 invocation policy, `pstack_agent` + presets, model settings, sync/report, license.
- [ ] NOTICE: upstream MIT, mirror chain, "independent port; aa2246740/pstack-dsh consulted only as prior-art facts, no code copied".
- [ ] CHANGELOG v0.1.0; tag `v0.1.0`; commit `docs: bilingual README, NOTICE, CHANGELOG; v0.1.0`; push + push tag.
- [ ] Final verification: `npm run check`, `git status` clean, `git log --oneline` shows 12 batches, tag points at HEAD.
