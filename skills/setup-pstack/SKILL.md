---
name: setup-pstack
description: Configure which DeepSeek Harness routes pstack uses per role and at what reasoning budget. Detects the routes this session can delegate to and writes ~/.agents/pstack-models.md. Use for /setup-pstack, "configure pstack models", "pstack budget", or changing pstack's model choices.
---

# Setup pstack

Write pstack's model settings, one route per role, to `~/.agents/pstack-models.md`.
DSH does not load that file on its own; pstack skills read it when they pick a
model for a child, and a missing line means `inherit-parent`.

## Steps

### 1. Detect available routes

Call `list_subagent_models`. That is the dependable source: it returns the
provider/model pairs and the reasoning efforts each route advertises. It returns
only the routes the Host authorizes for this session. The Subagent
model-selection setting is off by default, so a session that has not authorized
others returns only the parent's current route. To offer other routes, tell the
user to open **Plugins** in the sidebar, select **Subagent** in the Official
group, turn on the model-selection setting on that page, and select the routes.
On DSH 0.2.2-rc.5 the authorized list is recorded when a session is created, so
have the user start a new session and run `/setup-pstack` there. On DSH
0.2.3-alpha.4 and 0.3.x the setting is read on each call, so it applies in the
current session. DSH 0.2.3-alpha.4 and 0.3.x also offer **Default Subagent
model** on that page: when it names a route other than **Same as parent
agent**, a `pstack_agent` call that omits the route fields runs there instead
of on the parent route. If the tool is absent, ask the user to paste the
provider/model ids they can delegate to; never write a real value you have not
confirmed.

`inherit-parent` is always valid even though it is not a detected route. Do not
use `auto`; in DSH it means the same thing, and `inherit-parent` is the spelling
every other pstack file uses.

### 2. Load current state

The default role-to-route mapping is the shape in step 5. If the settings file
already exists, read it and treat its `# budget` line and its role values as the
current choices. Otherwise start from those defaults.

Drop lines whose role is not in step 5, such as `hardest tasks`,
`architect runners`, `reflect tooling`, or `why investigators`; those roles were
retired. Tell the user which lines you dropped.

Migrate older values instead of keeping them:

- A value is an old harness slug only when it is not `inherit-parent`, `auto`,
  or a route returned by `list_subagent_models` (for example an old slug ending
  in `-xhigh`, `-high`, `-fast`, or `-low`). If a detected route has the same
  model family, offer that `<provider>/<model>` at the effort its advertised
  ladder supports for the old token, and write it only if the user confirms. If
  no detected route has that family, write `inherit-parent` and say why. Never
  guess a provider or model id.
- A line of `auto` becomes `inherit-parent`.
- A `# budget: unlimited` line becomes `large`.
- A file without a `# defaults: 3` line is from an older setup; its per-role
  values are defaults, not choices, so replace each one with the step 5 default
  and say what you replaced.

Every other value is the user's choice and stays.

### 3. Budget, map, and confirm

**(a) Ask for a budget.** Prefer `ask_user_question` with these three options
and these exact labels; name the current budget when the file records one.

- `large — highest effort the route advertises`
- `medium — one step below the route's highest effort`
- `small — two steps below the route's highest effort`

**(b) Apply it.** Start from the step 5 defaults. Each role has a target effort:
`large` keeps the default, `medium` lowers it one step, `small` lowers it two,
on the effort ladder that `list_subagent_models` reports for that route. Never
invent an effort a route does not advertise, and never write an effort above the
route's highest. `inherit-parent` never changes.

Some roles are lists: `arena runners`, `arena cross-judge pool`, and
`interrogate reviewers`. One child runs per list entry, aliases included, so the
list length sets the fan-out. `arena cross-judge pool` runs one judge and only
tries values from a vendor other than the parent's; `inherit-parent` never
judges.

**(c) Show the roles and confirm.** Show every role with its route, and mark any
value that is not a detected route plus advertised effort as needing a choice.
Offer the detected routes at the route's supported efforts, plus
`inherit-parent`. For panel roles the value is a list, so say how many children
the list length produces.

When `list_subagent_models` returns only one route, say so and apply the
degradation rule in step 4 before confirming.

### 4. Single-route degradation

With one authorized route, including the default where the Subagent
model-selection setting is off:

- `arena runners`, `interrogate reviewers`, `swarm workers`, and the code roles
  may stay `inherit-parent`; the fan-out still buys independent context.
- `arena cross-judge pool` has no eligible judge. Write `inherit-parent` and
  tell the user that cross-judge is skipped, with
  `Skipped in DSH: cross-vendor judge (only one provider route).`
- Do not claim cross-vendor review when every child shares one vendor. The
  arena and interrogate skills already state this; keep the file consistent.

### 5. Write the file

Write `~/.agents/pstack-models.md` with no frontmatter, overwriting the whole
file so re-runs stay idempotent. Shape:

```
# pstack model configuration (DeepSeek Harness). One line per role.
# `inherit-parent`: the child runs on the session model (omit provider/model/effort).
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

A real value is `<provider>/<model>` with an optional effort token from that
route's advertised list, for example `opencode-go/deepseek-v4.1-flash max`.

### 6. Validate

Every real value must be a detected provider/model, and its effort must be in
that route's advertised efforts. `inherit-parent` always passes. On the
`pstack_agent` call, `provider` and `model` are supplied together;
`reasoning_effort` is valid only with both. Omit all three for `inherit-parent`.
If a chosen value is not available, stop and ask again.

### 7. Confirm and offer the verification skills

Tell the user which file was written and that pstack skills read it at task
start.

Then check whether the project has a way to drive the real app for proof. If it
does not, offer once: "want a project-local verification skill, so agents can
drive the app the way a user does and prove changes work? I can generate one
with /create-verification-skill." On yes, load the `create-verification-skill`
skill. On no, move on without pushing.

Check whether the project already has a formal verification skill. If it does
not, offer once: "want a formal verification skill, so agents can prove a key
property holds in every case in scope, not only the cases tests reach? I can
generate one with /create-formal-verification-skill." On yes, load that skill.
On no, move on.
