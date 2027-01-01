# pstack model settings

pstack maps roles to DeepSeek Harness routes in one plain-text file:

```
~/.agents/pstack-models.md
```

No frontmatter, one line per role, `#` comments allowed. A missing file means
every role inherits the session's model.

## Format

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

- A value is `inherit-parent` or `<provider>/<model>` plus an optional effort
  token advertised by that route, for example
  `opencode-go/deepseek-v4.1-flash max`.
- On the `pstack_agent` call, `provider` and `model` are supplied together and
  `reasoning_effort` is valid only with both. Omit all three for
  `inherit-parent`.
- Panel roles are comma-separated lists; the list length is the fan-out.
- `arena cross-judge pool` runs one judge and only considers a vendor other than
  the parent's. `inherit-parent` never judges.
- With a single authorized route (including while the Subagent model-selection
  setting is off), cross-judge has no eligible seat; the panel skills print
  `Skipped in DSH: cross-vendor judge (only one provider route).` instead of
  claiming independent review.

## Discover routes

```text
list_subagent_models
```

The tool returns the provider/model pairs and each route's advertised reasoning
efforts. It returns only the routes the Host authorizes for this session. The
Subagent model-selection setting is off by default, so a session that has not
authorized others returns only the parent's current route. To authorize more,
open **Plugins** in the sidebar, select **Subagent** in the Official group, and
turn on the model-selection setting on that page for the routes you want. On
DSH 0.2.2-rc.5 the authorized list is recorded when a session is created, so
start a new session afterward; DSH 0.2.3-alpha.4 and 0.3.x/0.4.x read the
setting on each call. DSH 0.2.3-alpha.4 and 0.3.x/0.4.x also offer **Default
Subagent model** on
that page; set to a route other than **Same as parent agent**, it replaces
parent inheritance for calls that omit the route fields. If the tool is not
mounted, ask the user for the ids; never guess.

## Who reads it

Every pstack skill that spawns a child reads this file at task start and passes
the role's route on the `pstack_agent` call as `provider`, `model`, and any
advertised `reasoning_effort`, omitting all three for `inherit-parent`.
`/setup-pstack` writes and migrates it.
