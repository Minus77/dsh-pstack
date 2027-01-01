# pstack-dsh · pstack for DeepSeek Harness

[![release](https://img.shields.io/github/v/tag/Minus77/dsh-pstack?label=release&color=3a42d6)](https://github.com/Minus77/dsh-pstack/tags) [![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5%20to%200.4.0--rc.2-3a42d6)](https://github.com/deepseek-ai) [![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

[中文](./README.md) · **English**

A DeepSeek Harness port of poteto's [pstack](https://github.com/backnotprop/pstack): 60 skills, 22 playbooks and 24 principles. Every skill body is rewritten for DSH, delegation runs through `pstack_agent` and agent presets, models are configured per role, and the bundle adds a pstack execution view that only appears once a conversation has actually used pstack. The view records triggers, skill loads and delegations. The compatibility gate covers DSH `0.2.2-rc.5`, `0.2.3-alpha.4`, `0.3.0-rc.4`, `0.3.0-rc.5` and `0.4.0-rc.2`; the real Web UI ran on all five versions with no uncaught page errors while switching sessions.

The methodology comes from poteto (Lauren Tan), a React core team member known in Chinese-speaking communities as 土豆姐. AI makes it easy to ship piles of code that look right and are wrong. Her approach runs the other way: if you want to go fast, go deep first. Write less code, and make it right. Reproduce the problem, fix the root cause, verify against the real artifact, and only then fan out to parallel agents you can trust. pstack is that approach written down as 60 skills, 22 playbooks and 24 principles. This repository is an unofficial DeepSeek Harness port. It changes only the call layer (DSH tool names, agent presets, per-role model settings) and leaves the methodology and the playbook steps alone.

How to use the playbooks, step by step: [the guide](./docs/guide/README.md). How the call layer maps to DSH: [the adaptation contract](./docs/harness/dsh.md).

![pstack execution view](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/03-tab.png)

> The screenshot comes from a real isolated DSH 0.3.0-rc.4 instance. The two conditional states are shown below. Real 0.4.0-rc.2 captures are in the [compatibility evidence](./docs/audit/evidence/dsh-040.md).

## Why

pstack is not code. It is the engineering discipline 土豆姐 uses every day, written down as an anti-slop workflow: understand the problem first, write less but better code, verify against the real artifact, then parallelize. It was written against Cursor tool names, model slugs and subagent types — copied verbatim into DSH, the model would follow dead instructions such as `~/.cursor/rules`, `subagent_type` and `claude-*`.

This port replaces **only the call layer**, keeping the strategy, quality bar and playbook steps intact:

- **Complete content**: 60 skills, 22 playbooks, 24 principles and 11 guide chapters, all DSH-native.
- **Reliable entry points**: `/poteto-mode` works; 19 hot skills plus `/setup-pstack` are model-invocable through the `skill` tool, the other 40 stay user-only and cost no standing tokens.
- **Executable delegation**: `pstack_agent` plus the `pstack-poteto-agent` / `pstack-comment-sicko` agent presets; models come from `~/.agents/pstack-models.md` per role.
- **Visible execution**: the read-only tab shows the phase rail, playbook steps, a run trace, agent formation, verification gates and session metrics. A direct skill such as `/how` shows a direct-skill run instead of pretending to wait for playbook steps.
- **Multi-version support**: `engines.dsh` covers the five tested versions; the compatibility gate checks npm and DSH semver rules, the skill provider, the client session and composer-overlay contracts, and 18 host and preset rows.
- **Verifiable**: contract tests, Cursor-residue lint, 60-skill verification, the DSH compatibility gate, the upstream report, and CI on Node 22/24 plus five DSH versions.
- **Maintainable**: the upstream baseline is pinned to `backnotprop/pstack` @ `8dc8b6a` (v0.15.51, 2026-12-21), including poteto's latest harness-agnostic model handling; `upstream.json` and `port/port-map.md` record the deltas.

## Features

| Capability | Detail |
| --- | --- |
| Full skill library | 60 skills covering investigation, design, coding, review, verification, writing and parallelism |
| 22 playbooks | Routed by `/poteto-mode`: bug fix, feature, refactor, perf, hillclimb, prototype, visual parity, babysit, shipping, autonomous run, and more |
| 24 principles | Laziness protocol, subtract before you add, fix root causes, prove it works, guard the context window, never block on the human… |
| pstack tab | A read-only conversation view: phase rail, playbook steps, run trace, agent formation, verification gates, session metrics |
| Run trace | Records triggers, `skill` loads and `pstack_agent` delegations (preset and task label, no prompt), capped at 40 per session |
| Direct skill runs | `/how` and similar skills show their own trigger and trace; playbook phases and steps stay hidden until `/poteto-mode` starts a playbook |
| Conditional visibility | The tab appears only in conversations that actually used pstack; every other tab bar is unchanged |
| Delegation | `pstack_agent` defaults to `pstack-poteto-agent`; `/no-comments` passes `pstack-comment-sicko` (read-only at the tool level) |
| Per-role models | `~/.agents/pstack-models.md` maps roles to `provider/model` + `reasoning_effort`, defaulting to `inherit-parent` |
| 19 + 1 catalog policy | Hot-path skills enter the DSH catalog; the rest stay user-only via `/name` |
| Multi-version DSH | Works on 0.2.2-rc.5, 0.2.3-alpha.4, 0.3.0-rc.4/rc.5 and 0.4.0-rc.2; 0.4 uses the new flex layout while older releases keep the composer-overlay path; CI runs the gate per version |
| Port gates | `test` / `verify` / `lint` / `compat` / `upstream-report`, plus CI on Node 22/24 and five DSH versions |
| Bilingual UI | Tab copy follows the DSH UI language (Chinese / English), nothing to configure |
| Read-only view | The tab reads session projections; it writes nothing and makes no extra model requests |

## The pstack tab

The tab does not exist until the conversation uses pstack. Once it does, the
current conversation gains the page; switching to a conversation that never used
pstack removes it again.

**A plain conversation: no pstack tab**

![A plain conversation has no pstack tab](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/01-hidden.png)

**After `/how`: the pstack tab appears with a direct skill run**

![The tab after /how in a direct skill run](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/02-appears.png)

Any one of these flips the conversation on, and it stays on:

- the user sends a direct prompt that starts with a pstack slash command
  (`/poteto-mode`, `/how`, `/why`, …);
- the model loads one of this bundle's skills with the `skill` tool;
- `pstack_agent` is called.

Synthetic contexts (the skill catalog, injected skill bodies) are ignored even
when they quote strings like `"/how"`, so plain conversations are not
misclassified.

**A running execution view**

![The execution view](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/03-tab.png)

| Region | Source | Meaning |
| --- | --- | --- |
| Phase rail | `todos` + recorded trigger | Trigger → Playbook → Execute → Verify → Ship, with the active phase highlighted; shown only when `/poteto-mode` or a later trigger started a playbook |
| Playbook steps | `todos` | The steps `/poteto-mode` writes into the todo list, with progress and the current step; DSH clears `todos` on the next `turn/start`, so this is the current turn's checklist |
| Run trace | `pstackActivity.trace` | Triggers, loaded skills and `pstack_agent` delegations (preset and task label); only the newest 40 entries, with no prompt field |
| Agent formation | `subagentCatalog` + session list | This conversation and its `pstack_agent` children: real session titles, running state, preset role and tokens; projections refresh on first sight and on completion |
| Verification gates | `todos` | Steps whose text names verification, testing, review or benchmarking as whole words; `Checkout` no longer counts |
| Metrics bar | `sessionStats` / `tokenUsage` / `contextPressure` / `contextBreakdown` | Context occupancy, input/output tokens, turns/steps, model and tool wall time |

A direct `/how`, `/why` or other skill shows a "Direct skill run" banner, the run trace and agent formation, without playbook phases, steps or verification gates. A `/poteto-mode` message in the same session turns the playbook view on.

**English execution view** (follows the DSH locale automatically)

![English UI](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/04-english.png)

![English UI with a plain conversation](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/05-english-hidden.png)

Implementation notes, the empty state and limits: [docs/ui-tab.md](./docs/ui-tab.md).

## Install

Requires DeepSeek Harness `0.2.2-rc.5`, `0.2.3-alpha.4`, `0.3.0-rc.4`, `0.3.0-rc.5` or `0.4.0-rc.2`
(`engines.dsh: ^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4 || ^0.4.0-rc.2`), Node.js `>= 22`, and a Web or Desktop profile. The compatibility gate runs on all five versions; the real Web UI was verified on all five (0.4.0-rc.2 uses the new flex layout, 0.2.2-rc.5 through 0.3.0-rc.5 use the legacy overlay attribute). Earlier 0.2.x releases, earlier 0.3.0 pre-releases and 0.4 pre-releases before 0.4.0-rc.2 were not tested and are outside the supported range.

### 1. Install through the plugin manager (recommended)

DSH → Settings → Plugins → Add plugin, then enter the package name:

```text
@minus77/pstack-dsh
```

To install straight from the GitHub tag instead, enter
`github:Minus77/dsh-pstack#v0.5.0`. The latest npm release is `0.3.4`; the 0.5.0 changes live on `main` and the `v0.5.0` tag until they are published to npm.

Restart or reload when the app asks.

<details>
<summary>Local directory install (development / offline)</summary>

```bash
git clone https://github.com/Minus77/dsh-pstack.git
```

Then pick that directory in the plugin manager. `plugin_manager`'s
`install_bundle` accepts a local absolute path.

</details>

<details>
<summary>Manually add the bundle to a profile</summary>

Edit `~/.dsh/profiles/<profile>/package.json` and append the package name to
`dsh.profile.bundles`:

```json
{
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app",
        "@minus77/pstack-dsh"
      ]
    }
  }
}
```

Restart that profile's Harness.

</details>

> The npm package is the scoped `@minus77/pstack-dsh`. The unscoped
> `pstack-dsh` belongs to another community port; they are not the same package
> and should not be installed together.

### 2. Verify the install

Open a new conversation and send `/poteto-mode describe your task in one line`.
After one turn the tab bar should show **pstack**. Open it: the run trace should
record the `/poteto-mode` trigger and agent formation should show this
conversation's real title. A direct skill prompt such as `/how describe this repo in one sentence`
should show "Direct skill run" instead of playbook phases.

## Usage

### Start a pstack run

```text
/setup-pstack
/poteto-mode fix the scroll drifting slightly every 750ms in this PR; reproduce first, then fix
```

`/poteto-mode` matches the task to a playbook, copies the steps into the todo
list and delegates through `pstack_agent` where needed. The phase rail and the
steps list in the tab follow along.

If the model writes no todos, the rail still shows the current phase,
`Playbook steps` waits for steps, and the run trace still records the trigger
and any delegations. The next `turn/start`, including the automatic turn after
a background child finishes, clears the previous checklist under DSH's todo
rules.

### Call a skill directly

Skills also work without the mode:

| Situation | Skill |
| --- | --- |
| Understand a subsystem | `/how`, `/why`, `/teach` |
| Settle the shape before code | `/architect`, `/blast-radius` |
| Failing test first | `/tdd` |
| Review | `/interrogate`, `/no-comments` |
| Parallel attempts / fan-out | `/arena`, `/swarm` |
| Strip comments and AI prose | `/no-comments`, `/unslop`, `/no-prose` |
| Verification and delivery | `/create-verification-skill`, `/show-me-your-work`, `/benchmark-checklist` |

Full catalog: [the guide](./docs/guide/README.md).

### Model settings

```text
~/.agents/pstack-models.md
```

```text
# defaults: 3
# budget: large
feature, refactoring: inherit-parent
bug-fix: inherit-parent
arena runners: inherit-parent, inherit-parent, inherit-parent
swarm workers: inherit-parent
```

`/setup-pstack` detects the available routes and writes the file. With a single
authorized route, `arena cross-judge` is skipped with an explicit line instead of
faking a cross-vendor verdict. Full template:
[docs/harness/models-template.md](./docs/harness/models-template.md).

`list_subagent_models` returns only the routes DSH authorizes for this session.
DSH's Subagent model-selection setting is off by default, so discovery returns
only the parent route until you enable it. To use other routes, open
**Plugins → Subagent** and enable the setting for the routes you want (in
0.2.2-rc.5 the page is **Settings → Plugins → Subagent**). DSH 0.2.2-rc.5
records the authorized list when a session starts, so start a new session and
rerun `/setup-pstack` there. DSH 0.2.3-alpha.4 and 0.3.x/0.4.x read the setting on
each call, so rerunning `/setup-pstack` in the current session is enough. Those
newer versions also offer **Default Subagent model** on the same page: when it
names another route, a `pstack_agent` call that omits the route fields runs
there instead of on the parent route.

`inherit-parent` means omit `provider`, `model` and `reasoning_effort`; the
child inherits the parent route unless DSH 0.2.3-alpha.4 or 0.3.x/0.4.x has a
**Default Subagent model** set to another route. With one authorized route
every role stays `inherit-parent` and the panel skips cross-vendor judges.
Same-model fan-out still buys independent context, but it shares one vendor's
blind spots.

### Update and uninstall

- Update: re-add `@minus77/pstack-dsh` in the plugin manager, switch to a newer
  tag such as `#v0.5.0`, or update the local checkout and reinstall.
- Uninstall: remove `@minus77/pstack-dsh` in the plugin manager. Skills and the
  tab disappear; existing session logs are untouched.

## Skills

| Group | Count | Examples |
| --- | --- | --- |
| Entry and playbooks | 1 + 22 | `/poteto-mode`, bug-fix, feature, shipping, autonomous-run |
| Principles | 24 | Laziness protocol, subtract before you add, prove it works, never block on the human |
| Understanding and writing | 16 | `/how`, `/why`, `/teach`, `/recall`, `/unslop`, `/technical-writing` |
| Engineering and verification | 12 | `/architect`, `/tdd`, `/blast-radius`, `/statechart`, verification-skill generators |
| Parallel and adversarial | 4 | `/arena`, `/swarm`, `/interrogate`, `/figure-it-out` |
| Configuration and meta | 3 | `/setup-pstack`, `/poteto-help`, `/make-bot-ui` |

The 11 upstream guide chapters are adapted as well: [docs/guide](./docs/guide/README.md).
The rewrite rules live in [docs/harness/dsh.md](./docs/harness/dsh.md).

## Development

```bash
npm install
npm test           # contract tests: provider, projection, client render, version range
npm run smoke:pack # pack the tarball, install it in a scratch dir, load the installed entry points
npm run check      # verify (60 skills + invocation policy) + lint (Cursor residue)
npm run compat     # check engine range, provider, client session and composer-overlay contracts, and 18 host/preset rows
npm run upstream   # upstream change report (needs a .upstream/pstack checkout)
```

`npm run compat` reads `DSH_INSTALL_DIR` by default; the Desktop app uses its
installed version automatically. To check another version, pass `--dsh-dir`:

```bash
node scripts/check-dsh-compat.mjs --dsh-dir /path/to/dsh/node_modules/@deepseek-ai/dsh
```

CI runs tests and static gates on Node 22/24, then installs `0.2.2-rc.5`,
`0.2.3-alpha.4`, `0.3.0-rc.4`, `0.3.0-rc.5` and `0.4.0-rc.2` separately and runs
the compatibility gate on each.

```
lib/index.js        host skill provider
lib/projection.js   pstackActivity projection (tab visibility plus the run trace)
client.js           browser half: the pstack execution view
skills/             the 60 skills (including playbooks / references / scripts)
agents/             the two subagent personas
cordis.patch.yml    bundle patch: provider + pstack_agent + two presets
scripts/            run-tests / verify / lint / compat / upstream-report
port/               port map, upstream baseline, exception lists
docs/               design, adaptation contract, guide, tab notes
test/               contract tests: provider, projection, client render, version range
```

Commits use English Conventional Commits; every batch is pushed straight to
`main` and releases are tagged. Upstream sync is report plus manual rewrite, not
an automatic merge — see `port/port-map.md`.

## Known limits

- **Web / Desktop profiles only**: headless and ACP profiles have no agent
  preset service, so `pstack_agent` is unavailable.
- **Single-route degradation**: when DSH's Subagent model selection is off or
  only one route is authorized, same-model fan-out still works, but the
  cross-vendor judge seat is skipped with an explicit line.
- **Cursor-only features have no 1:1 mapping**: Automations, Bugbot, cloud
  agents, `/loop` and cursor-team-kit tools degrade or print `Skipped in DSH`
  per the adaptation contract.
- **Playbook steps follow DSH's todo lifecycle**: the `todos` projection clears
  on the next `turn/start`. A child completion starts a new turn, so the
  previous checklist may be gone after a delegation finishes; the run trace and
  agent formation remain.
- **The run trace records pstack signals only**: trigger command names, this
  bundle's skill names, the `pstack_agent` preset, a model-authored task label
  and timestamps. The `prompt` field, raw child names, tool bodies and model
  reasoning stay out. The label is the model's `description`, flattened to one
  line and capped at 120 characters, so treat it as session-visible metadata.
  The newest 40 entries are kept and older ones are dropped; the card shows the
  current count without a separate marker for dropped entries.
- **Compatibility has boundaries**: only 0.2.2-rc.5, 0.2.3-alpha.4,
  0.3.0-rc.4, 0.3.0-rc.5 and 0.4.0-rc.2 were tested. The real Web UI passed on
  all five: a blank session hides the tab, playbook and `/how` sessions show and
  render it, a new session removes it, and page errors stay at 0. The layout
  uses the new flex View on 0.4.0-rc.2 and the legacy composer-overlay attribute
  on 0.2.2-rc.5 through 0.3.0-rc.5. All five replay durable v4 logs written on
  0.3.0-rc.4; no new model turn or live `pstack_agent` dispatch ran on those
  runtimes. 0.3.0-rc.1 through rc.3, 0.4 pre-releases before 0.4.0-rc.2 and
  earlier 0.2.3 alphas are outside the range.
- **No money costs**: the DSH client exposes no price table, so the tab reports
  tokens and wall time only.
- **Upstream sync is manual**: skill bodies are fully rewritten, so upstream
  diffs cannot be merged automatically.

## Privacy

- The tab is read-only: it reads this conversation's session projections,
  writes nothing, makes no extra model requests and never touches the network.
- The run trace stores only the trigger command, skill name, preset, task label
  and timestamp; it never stores the `prompt` field or skill bodies. The task
  label is the model-authored `description`, capped at 120 characters; do not
  put secrets or unwanted content there.
- The plugin collects no telemetry; `/setup-pstack` only writes
  `~/.agents/pstack-models.md`.
- Session data stays in DSH's own storage; uninstalling the bundle does not
  delete history.

## Credits and license

- Skills, playbooks, principles and personas: poteto (Lauren Tan, 土豆姐), MIT, from
  [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack)
  via the [backnotprop/pstack](https://github.com/backnotprop/pstack) mirror @
  `8dc8b6a` (v0.15.51, 2026-12-21).
- This port (bundle, provider, presets, rewrites, tab, scripts): © Lewis Wu,
  MIT. Full provenance in [NOTICE](./NOTICE).
- The earlier community port
  [aa2246740/pstack-dsh](https://github.com/aa2246740/pstack-dsh) was consulted
  for facts only; no code or prose was copied.
- UI screenshots come from real runs in an isolated `DSH_HOME`; the data comes
  from genuine read-only calls against `dsh-pstack`.

[中文](./README.md)
