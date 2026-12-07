# pstack-dsh

A **DeepSeek Harness** port of poteto's [pstack](https://github.com/backnotprop/pstack).

pstack is a set of anti-slop engineering disciplines: 60 skills, 22 playbooks, and
24 principles, all written as Markdown with no runtime code. It was written for
Cursor. This repository swaps the harness call layer for native DSH mechanisms.
The strategy, quality bar, and playbook steps are unchanged.

> Independent port, not an official project. The upstream authors did not write
> it and do not endorse it. See [NOTICE](./NOTICE).

## What it adds to DSH

- **`/poteto-mode` entry point**: matches a task to one of 22 playbooks and routes
  steps to the other skills.
- **60 skills**: how/why/teach, architect/blast-radius/tdd,
  arena/swarm/interrogate, verification-skill generators (including TLA+/Lean
  formal verification), unslop/technical-writing, and more.
- **19 hot skills in the catalog**: loadable with the `skill` tool. The other 40
  are user-only and cost no standing tokens.
- **Two named subagents**: `pstack_agent` runs `pstack-poteto-agent` (code work)
  by default; `/no-comments` passes `agent_preset: pstack-comment-sicko`
  (read-only comment review).
- **Per-role models**: `~/.agents/pstack-models.md` in DSH vocabulary
  (`provider/model` + `reasoning_effort`), defaulting to `inherit-parent`.
- **A verifiable port**: `lint` rejects Cursor residue, `verify` checks all 60
  skills, `compat` checks the installed DSH version, `upstream-report` lists
  upstream changes.

## The pstack tab

A conversation gains the **pstack** tab only after it has actually used pstack —
by running `/poteto-mode` (or any pstack skill), by the model loading a pstack
skill through the `skill` tool, or by calling `pstack_agent`. Sessions that never
touch pstack keep their normal tab bar. The tab appears on first use, stays for
that conversation, and disappears when you switch to a session that never used
pstack.

- **Phase rail**: Trigger -> Playbook -> Execute -> Verify -> Ship, with the
  current phase highlighted.
- **Playbook steps**: read from the `todos` projection, with progress and the
  current step.
- **Agent formation**: this conversation plus `pstack_agent` children and their
  running state.
- **Session data**: context occupancy, input/output tokens, turns/steps, model
  and tool wall time.

The tab is read-only: every number comes from DSH session projections
(`todos`, `subagentCatalog`, `sessionStats`, `tokenUsage`, `contextPressure`,
`contextBreakdown`) and nothing is written back.

![pstack tab](docs/ui/pstack-tab.png)

Left: a session that never used pstack has no tab. Right: the tab after `/poteto-mode`.

![hidden on a plain session](docs/ui/tab-hidden.png)
![visible after /poteto-mode](docs/ui/tab-visible.png)

See [docs/ui-tab.md](docs/ui-tab.md) for data sources, the empty state, and
limits.

## Install

Requires DeepSeek Harness `0.2.2-rc.5` (`engines.dsh: >=0.2.2-rc.5 <0.3.0`) and a
Web or Desktop profile. A headless profile has no agent-preset service and is not
supported.

Local directory:

```sh
git clone https://github.com/Minus77/dsh-pstack.git
# DSH -> Settings -> Plugins -> Add plugin -> pick the pstack-dsh directory
```

GitHub tag:

```text
github:Minus77/dsh-pstack#v0.1.0
```

There is no npm release: the `pstack-dsh` name belongs to another community
port. This package is `private: true`.

## Quick start

1. In a new session, run `/setup-pstack` and pick a budget. With a single
   provider route every role becomes `inherit-parent`, which is expected.
2. Run `/poteto-mode <your task>`. The mode routes through playbooks and
   delegates through `pstack_agent` when needed.

Direct entries: `/how`, `/why`, `/architect`, `/tdd`, `/unslop`, `/no-comments`,
`/blast-radius`, `/benchmark-checklist`, `/interrogate`, `/arena`, `/swarm`.

## Model settings

`~/.agents/pstack-models.md`, one role per line, no frontmatter:

```text
# defaults: 3
# budget: large
feature, refactoring: inherit-parent
arena runners: inherit-parent, inherit-parent, inherit-parent
arena cross-judge pool: inherit-parent
swarm workers: inherit-parent
```

`/setup-pstack` detects, migrates, and writes it. With one provider route the
cross-vendor judge seat is skipped with an explicit
`Skipped in DSH: cross-vendor judge (only one provider route).` line instead of
faking an independent verdict.

## Layout

```
skills/            60 skills (including poteto-mode playbooks/references/scripts)
agents/            the two subagent personas
lib/index.js       host skill provider over skills/
cordis.patch.yml   bundle patch: provider + pstack_agent + two agent presets
docs/harness/      adaptation contract (dsh.md) and model template
docs/guide/        the 11 upstream guide chapters, DSH-adapted
scripts/           verify / lint / compat / upstream-report
port/              port map, lint allowlist, verify exceptions
```

## Develop

```sh
npm install
npm run check      # verify + lint
npm run compat     # compare with the installed DSH
npm run upstream   # upstream change report (needs .upstream/pstack)
```

`docs/harness/dsh.md` is the rewrite contract. Read it before editing any skill.

## Known limits

- Targets Web/Desktop profiles; headless/ACP profiles lack `pstack_agent`.
- Single-provider sessions degrade the multi-vendor panels (same-model fan-out
  still buys independent context).
- Cursor-only features have no 1:1 mapping: Automations, Bugbot, cloud agents,
  `/loop`, and cursor-team-kit tools degrade or skip per `docs/harness/dsh.md`.
- Upstream sync is a report plus manual rewrite, not an automatic merge.

## Credits and license

- Skills: poteto (Lauren Tan), MIT, from
  [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack) via
  the [backnotprop/pstack](https://github.com/backnotprop/pstack) mirror.
- Port: Lewis Wu, MIT. Full provenance in [NOTICE](./NOTICE); license in
  [LICENSE](./LICENSE).
- The earlier community port
  [aa2246740/pstack-dsh](https://github.com/aa2246740/pstack-dsh) was consulted for
  facts only; no code or prose was copied.
