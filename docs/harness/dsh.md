# DeepSeek Harness map

pstack was written for Cursor. This file is the DeepSeek Harness contract every
skill, playbook, and principle in this package follows. Read it once per task;
then read the skill you are running.

The upstream prose is the source of truth for **what to do**. This file only
says **how to call the harness**. Never invent a tool, field, path, or model
name that is not listed here.

## Tools

| pstack says (Cursor) | DeepSeek Harness | Notes |
|---|---|---|
| `Read`, "read the file" | `read` | absolute or workspace-relative path |
| `Grep`, `Glob` | `grep`, `glob` | |
| `Shell`, bash | `bash` | background with `run_in_background`, then `job_output` / `job_kill` |
| `Write`, `Edit` | `write`, `edit` | read before edit |
| `TodoWrite`, "copy the steps into the todolist" | `todo_write` | whole-list replace: send every todo, status `pending\|in_progress\|completed` |
| `AskQuestion` | `ask_user_question` | options + `multi_select`; skip if the answer is discoverable |
| WebSearch / WebFetch | `web_fetch` | `web_search` only if the session mounts it |
| deliverable / artifact | `present` | files the human should open |
| `Task(run_in_background: true)` | `pstack_agent` / `subagent` | background by default; completion notice arrives on its own |
| `Skill` / "the **name** skill" | `skill` (hot) or `read ../<name>/SKILL.md` (cold) | see "Loading a skill" |
| `/loop` | `schedule_create` | a recurring prompt delivered to this session |
| Cursor Automations | `schedule_create` / webhook plugin | otherwise `Skipped in DSH` |
| Bugbot | `gh pr view --comments` / `gh api` | Bugbot is a GitHub review-thread reader now |
| Cursor cloud agents | local `git worktree` | never claim a cloud machine |
| `~/.cursor/...`, `~/.claude/...` | see Paths | |

## Subagents

`pstack_agent` is pstack's delegation tool. It runs a background child and
returns at once; the completion notice arrives on its own. Do not poll, and do
not wait for a result inside the same step.

```
pstack_agent
  description: <3-5 words>
  prompt: <the full brief: goal first, then the task, then file pointers>
  agent_preset: pstack-comment-sicko   # only for read-only comment review
  cwd: <optional working directory>
  provider / model / reasoning_effort   # optional; omit to inherit the session
```

- Default child preset: `pstack-poteto-agent`. It already carries the poteto
  persona; the prompt still opens with "Read `<abs path>/skills/poteto-mode/SKILL.md`
  in full before any work", because the skill is the contract, not the preset.
- `/no-comments` spawns `agent_preset: pstack-comment-sicko`. It never edits.
- The official `subagent` tool is the fallback if `pstack_agent` is missing:
  same shape without `agent_preset`, and it cannot select a model.
- `subagent_fork` is for a child that must see this conversation; prefer fresh
  children so the main context stays small.
- Steer or inspect a live child with `send_message`, `list_agents`,
  `wait_agent`; interrupt only when the work is genuinely wrong.
- Fan-out: issue several `pstack_agent` calls in one message to run them in
  parallel. For more than ~5 workers, or a scripted fan-out, use the `workflow`
  tool instead of hand-spawning.
- Isolation: no field gives a child its own worktree. If a task needs one, run
  `git worktree add <path>` yourself and put the absolute path in the prompt.
- Read-only children: no `readonly` flag; say "do not modify files" in the
  prompt and check `git status` after the child returns.
- `run_in_background`, `environment: "cloud"`, `subagent_type`, `readonly`,
  `resume` are not DSH fields. Drop them.

## Loading a skill

- The human types `/poteto-mode` (or any user-invocable skill). That body is
  injected; do not call `skill` again for it.
- The 19 hot skills are model-invocable: load them with the `skill` tool, e.g.
  `skill({ name: "unslop" })`.
- The other 40 are user-only. To load one, `read` the file at
  `<this skill's base directory>/../<name>/SKILL.md` and follow it. The loaded
  skill result states its base directory; resolve every relative reference
  against it.
- Do not infer instructions from a catalog summary. Read the body.

Hot (model-invocable): `unslop`, `how`, `why`, `architect`, `arena`, `swarm`,
`interrogate`, `tdd`, `no-comments`, `technical-writing`,
`benchmark-checklist`, `blast-radius`, `figure-it-out`, `show-me-your-work`,
`create-verification-skill`, `create-formal-verification-skill`,
`maintain-verification-skill`, `maintain-formal-verification-skill`,
`statechart`, plus `setup-pstack`.

## Models

pstack roles map to DSH routes through `~/.agents/pstack-models.md` (no
frontmatter):

```
# pstack model configuration (DeepSeek Harness). One line per role.
# inherit-parent: the child runs on the session model (omit provider/model/effort).
# A real value is `<provider>/<model>` plus an optional advertised effort token; pass `provider`, `model`, and `reasoning_effort` together on `pstack_agent`.
# defaults: 3
# budget: large
feature, refactoring: inherit-parent
bug-fix: inherit-parent
perf-issue: inherit-parent
hillclimb: inherit-parent
judgment and prose: inherit-parent
arena runners: inherit-parent, inherit-parent, inherit-parent
arena cross-judge pool: inherit-parent
swarm workers: inherit-parent
interrogate reviewers: inherit-parent, inherit-parent
```

- A value is `inherit-parent`, or `<provider>/<model>` with an optional effort
  token the route actually advertises. Discover routes with
  `list_subagent_models`.
- Authorization: `list_subagent_models` returns only the routes the Host
  authorizes for this session. The Subagent model-selection setting is off by
  default, so with it off you see only the parent's current route. Turn it on
  and select the routes you want on the **Subagent** page under **Plugins** in
  the sidebar. On DSH 0.2.2-rc.5 the authorized list is recorded when a session is
  created, so start a new session afterward; DSH 0.2.3-alpha.4 and 0.3.x/0.4.x
  read the setting on each call. DSH 0.2.3-alpha.4 and 0.3.x/0.4.x also offer
  **Default
  Subagent model** on that page; set to a route other than **Same as parent
  agent**, it replaces parent inheritance for calls that omit the route fields.
- On the `pstack_agent` call, `provider` and `model` are supplied together;
  `reasoning_effort` is valid only with both. Omit all three for
  `inherit-parent`.
- Never pass a Cursor slug (`-xhigh`, `-fast`, `gemini-`, `claude-`). Those are
  not DSH model ids.
- One authorized route (including while the Subagent model-selection setting is
  off): same-model fan-out is allowed, but say "same vendor, shared blind spots"
  when a skill claims independent review. Skip the cross-vendor judge and write
  `Skipped in DSH: cross-vendor judge (only one provider route).`
- Two or more authorized routes including a non-parent vendor: restore pstack's
  full panel semantics.

## Paths

| What | Where |
|---|---|
| DSH home | `$DSH_HOME` (default `~/.dsh`) |
| profile | `$DSH_PROFILE`, directory `$DSH_PROFILE_DIR` |
| installation | `$DSH_INSTALL_DIR` |
| skills, project | `<workspace>/.dsh/skills`, `<workspace>/.agents/skills` |
| skills, user | `~/.dsh/skills`, `~/.agents/skills` |
| pstack package root | the `skills` directory's parent; derive it from a loaded skill's base directory |
| model settings | `~/.agents/pstack-models.md` |
| session logs | `$DSH_HOME/sessions/<workspace-slug>/<session-id>/session.v4.jsonl.zstd` |

Workspace slug: the absolute workspace path with every `/` and `.` replaced by
`-`, wrapped in `--` (for example
`--Users-me-Documents-proj--`). Read the current workspace's folder only.

Session logs are zstd-compressed JSONL:

```sh
zstd -dc "$DSH_HOME/sessions/--Users-me-proj--/<session-id>/session.v4.jsonl.zstd" | tail -20
```

Pick the newest `session.v4.jsonl.zstd` by modification time for the current
session. If the profile mounts a session-query tool, prefer it. Never scan other
workspaces.

## Harness features

- **`/loop`**: use `schedule_create` with an rrule that fires while the work is
  in flight, or keep iterating inside this session when no scheduler is
  mounted. Never sleep-loop forever.
- **Autonomous runs**: `create_goal` / `update_goal` keep a same-session goal
  alive across continuation rounds. pstack's "don't stop until done" applies
  inside a goal round.
- **Automations**: DSH has no Cursor Automations runtime. Use `schedule_create`
  or the webhook plugin when installed; otherwise `Skipped in DSH`.
- **PR work**: `gh` works through `bash`; `gh pr view --comments`,
  `gh pr checks`, `gh api` replace Bugbot and Cursor's PR tool.
- **Browser/UI work**: no built-in browser tool in the standard preset. Use the
  session's browser automation skill if present (for example `agent-browser`),
  Playwright through `bash`, or `tmux`/PTY for CLIs.
- **Missing skills**: `create-skill`, `deslop`, `control-ui`, `control-cli` come
  from Cursor or `cursor-team-kit` and are not shipped here. Do the equivalent
  work by hand: reread the diff (deslop), drive the app (control-*), or follow
  the Agent Skills format (create-skill).

Unknown or unavailable step: write one line
`Skipped in DSH: <step>. <reason>.`, then continue with the next step. Do not
stop, ask, or retry.

## Frontmatter

Allowed keys: `name`, `description`, `whenToUse`, `disable-model-invocation`,
`user-invocable`. Nothing else. Drop `icon`, `color`, `paths`, `mode`,
`reminder`, and `model`.

`disable-model-invocation: true` means user-only: the model catalog and the
`skill` tool never see it; only the human's `/name` gesture loads it. The 19 hot
skills above do not carry the key; every other skill does. `setup-pstack` never
carries it.

## Writing rules

- English, same voice and structure as upstream. Change the call layer, not the
  strategy, the quality bar, the decisiveness, or the steps.
- Tool names and parameters in backticks (`` `read` ``, `` `todo_write` ``).
- Relative references only, resolved against the skill base directory. No
  absolute paths, no `~/.cursor`, no `~/.claude`.
- Facts you cannot know: say so and run the check. Never hand the human a check
  the agent could run.
- No Cursor nouns anywhere in shipped content: `Cursor`, `.cursor`, `Bugbot`
  as a product, `subagent_type`, `claude-*`, `gemini-*`, `run_in_background`,
  `/loop`, `control-ui`, `deslop`. Provenance documents (README, NOTICE,
  docs/design.md, port/) may name Cursor because they explain the port.

## Gates before you report

```sh
node scripts/lint-no-cursor-terms.mjs --only <your path>
node scripts/verify-skills.mjs --expect 60
```

Both must pass. You never run `git`: the lead owns commits. Report back only
the files you changed, the two command results, and anything you had to skip.
