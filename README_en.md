# pstack-dsh · pstack for DeepSeek Harness

[![release](https://img.shields.io/github/v/tag/Minus77/dsh-pstack?label=release&color=3a42d6)](https://github.com/Minus77/dsh-pstack/tags) [![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-3a42d6)](https://github.com/deepseek-ai) [![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

[中文](./README.md) · **English**

A DeepSeek Harness port of poteto's [pstack](https://github.com/backnotprop/pstack): 60 skills, 22 playbooks and 24 principles. Every skill body is rewritten for DSH, delegation runs through `pstack_agent` and agent presets, models are configured per role, and the bundle adds a pstack execution view that only appears once a conversation has actually used pstack — plus four verifiable port gates.

The methodology comes from poteto (Lauren Tan), a React core team member known in Chinese-speaking communities as 土豆姐. AI makes it easy to ship piles of code that look right and are wrong. Her approach runs the other way: if you want to go fast, go deep first. Write less code, and make it right. Reproduce the problem, fix the root cause, verify against the real artifact, and only then fan out to parallel agents you can trust. pstack is that approach written down as 60 skills, 22 playbooks and 24 principles. This repository is an unofficial DeepSeek Harness port. It changes only the call layer (DSH tool names, agent presets, per-role model settings) and leaves the methodology and the playbook steps alone.

How to use the playbooks, step by step: [the guide](./docs/guide/README.md). How the call layer maps to DSH: [the adaptation contract](./docs/harness/dsh.md).

![pstack execution view](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/03-tab.png)

> The flow data in this screenshot is demo data. The two real conditional states are shown below.

## Why

pstack is not code. It is the engineering discipline 土豆姐 uses every day, written down as an anti-slop workflow: understand the problem first, write less but better code, verify against the real artifact, then parallelize. It was written against Cursor tool names, model slugs and subagent types — copied verbatim into DSH, the model would follow dead instructions such as `~/.cursor/rules`, `subagent_type` and `claude-*`.

This port replaces **only the call layer**, keeping the strategy, quality bar and playbook steps intact:

- **Complete content**: 60 skills, 22 playbooks, 24 principles and 11 guide chapters, all DSH-native.
- **Reliable entry points**: `/poteto-mode` works; 19 hot skills plus `/setup-pstack` are model-invocable through the `skill` tool, the other 40 stay user-only and cost no standing tokens.
- **Executable delegation**: `pstack_agent` plus the `pstack-poteto-agent` / `pstack-comment-sicko` agent presets; models come from `~/.agents/pstack-models.md` per role.
- **Verifiable**: four gates — Cursor-residue lint, 60-skill verify, DSH compatibility check, upstream change report.
- **Maintainable**: the upstream baseline is pinned to `backnotprop/pstack` @ `bbbb41f` (v0.15.51); `upstream.json` and `port/port-map.md` record the deltas.

## Features

| Capability | Detail |
| --- | --- |
| Full skill library | 60 skills covering investigation, design, coding, review, verification, writing and parallelism |
| 22 playbooks | Routed by `/poteto-mode`: bug fix, feature, refactor, perf, hillclimb, prototype, visual parity, babysit, shipping, autonomous run, and more |
| 24 principles | Laziness protocol, subtract before you add, fix root causes, prove it works, guard the context window, never block on the human… |
| pstack tab | A conversation view: phase rail, playbook steps, agent formation, verification gates, session metrics |
| Conditional visibility | The tab appears only in conversations that actually used pstack; every other tab bar is unchanged |
| Delegation | `pstack_agent` defaults to `pstack-poteto-agent`; `/no-comments` passes `pstack-comment-sicko` (read-only at the tool level) |
| Per-role models | `~/.agents/pstack-models.md` maps roles to `provider/model` + `reasoning_effort`, defaulting to `inherit-parent` |
| 19 + 1 catalog policy | Hot-path skills enter the DSH catalog; the rest stay user-only via `/name` |
| Port gates | `verify` / `lint` / `compat` / `upstream-report` scripts |
| Bilingual UI | Tab copy follows the DSH UI language (Chinese / English), nothing to configure |
| Read-only view | The tab reads session projections; it writes nothing and makes no extra model requests |

## The pstack tab

The tab does not exist until the conversation uses pstack. Once it does, the
current conversation gains the page; switching to a conversation that never used
pstack removes it again.

**A plain conversation: no pstack tab**

![A plain conversation has no pstack tab](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/01-hidden.png)

**After `/poteto-mode`: the pstack tab appears**

![The tab after /poteto-mode](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/02-appears.png)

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
| Phase rail | derived from `todos` | Trigger → Playbook → Execute → Verify → Ship, with the active phase highlighted |
| Playbook steps | `todos` | The steps `/poteto-mode` copies into the todo list, with progress and the current step |
| Agent formation | `subagentCatalog` + session list | This conversation and its `pstack_agent` children: role, state, tokens |
| Verification gates | `todos` | Steps whose text names verification, review or benchmarking |
| Metrics bar | `sessionStats` / `tokenUsage` / `contextPressure` / `contextBreakdown` | Context occupancy, input/output tokens, turns/steps, model and tool wall time |

**English UI** (follows the DSH locale automatically)

![English UI](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/04-english.png)

![English UI with a plain conversation](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/05-english-hidden.png)

Implementation notes, the empty state and limits: [docs/ui-tab.md](./docs/ui-tab.md).

## Install

Requires DeepSeek Harness `0.2.2-rc.5` (`engines.dsh: >=0.2.2-rc.5 <0.3.0`),
Node.js `>= 22`, and a Web or Desktop profile.

### 1. Install through the plugin manager (recommended)

DSH → Settings → Plugins → Add plugin, then enter the package name:

```text
@minus77/pstack-dsh
```

To install straight from the GitHub tag instead, enter
`github:Minus77/dsh-pstack#v0.3.3`.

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
After one turn the tab bar should show **pstack**; open it and the agent
formation section should list this conversation.

## Usage

### Start a pstack run

```text
/setup-pstack
/poteto-mode fix the scroll drifting slightly every 750ms in this PR; reproduce first, then fix
```

`/poteto-mode` matches the task to a playbook, copies the steps into the todo
list and delegates through `pstack_agent` where needed. The phase rail and the
steps list in the tab follow along.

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
provider route, `arena cross-judge` is skipped with an explicit line instead of
faking a cross-vendor verdict. Full template:
[docs/harness/models-template.md](./docs/harness/models-template.md).

### Update and uninstall

- Update: re-add `@minus77/pstack-dsh` in the plugin manager, or update the
  local checkout and reinstall.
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
npm run check      # verify (60 skills + invocation policy) + lint (Cursor residue)
npm run compat     # check the provider contract against the installed DSH 0.2.2-rc.5
npm run upstream   # upstream change report (needs a .upstream/pstack checkout)
```

```
lib/index.js        host skill provider
lib/projection.js   pstackActivity projection (decides whether the tab appears)
client.js           browser half: the pstack execution view
skills/             the 60 skills (including playbooks / references / scripts)
agents/             the two subagent personas
cordis.patch.yml    bundle patch: provider + pstack_agent + two presets
scripts/            verify / lint / compat / upstream-report
port/               port map, upstream baseline, exception lists
docs/               design, adaptation contract, guide, tab notes
```

Commits use English Conventional Commits; every batch is pushed straight to
`main` and releases are tagged. Upstream sync is report plus manual rewrite, not
an automatic merge — see `port/port-map.md`.

## Known limits

- **Web / Desktop profiles only**: headless and ACP profiles have no agent
  preset service, so `pstack_agent` is unavailable.
- **Single-provider degradation**: same-model fan-out still works, but the
  cross-vendor judge seat is skipped with an explicit line.
- **Cursor-only features have no 1:1 mapping**: Automations, Bugbot, cloud
  agents, `/loop` and cursor-team-kit tools degrade or print `Skipped in DSH`
  per the adaptation contract.
- **The tab has no skill-load dimension yet**: DSH publishes no skill-load
  projection; a Host-side projection is planned.
- **Child token counts can lag**: a freshly spawned child needs one projection
  refresh before its token count appears.
- **No money costs**: the DSH client exposes no price table, so the tab reports
  tokens and wall time only.
- **Upstream sync is manual**: skill bodies are fully rewritten, so upstream
  diffs cannot be merged automatically.

## Privacy

- The tab is read-only: it reads this conversation's session projections,
  writes nothing, makes no extra model requests and never touches the network.
- The plugin collects no telemetry; `/setup-pstack` only writes
  `~/.agents/pstack-models.md`.
- Session data stays in DSH's own storage; uninstalling the bundle does not
  delete history.

## Credits and license

- Skills, playbooks, principles and personas: poteto (Lauren Tan, 土豆姐), MIT, from
  [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack)
  via the [backnotprop/pstack](https://github.com/backnotprop/pstack) mirror @
  `bbbb41f` (v0.15.51).
- This port (bundle, provider, presets, rewrites, tab, scripts): © Lewis Wu,
  MIT. Full provenance in [NOTICE](./NOTICE).
- The earlier community port
  [aa2246740/pstack-dsh](https://github.com/aa2246740/pstack-dsh) was consulted
  for facts only; no code or prose was copied.
- UI screenshots come from a real local instance; the one marked "demo data"
  uses constructed data to show the running layout.

[中文](./README.md)
