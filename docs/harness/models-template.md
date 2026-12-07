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
- Panel roles are comma-separated lists; the list length is the fan-out.
- `arena cross-judge pool` runs one judge and only considers a vendor other than
  the parent's. `inherit-parent` never judges.
- With a single provider route, cross-judge has no eligible seat; the panel
  skills print `Skipped in DSH: cross-vendor judge (only one provider route).`
  instead of claiming independent review.

## Discover routes

```text
list_subagent_models
```

The tool returns the provider/model pairs and each route's advertised reasoning
efforts. If the tool is not mounted, ask the user for the ids; never guess.

## Who reads it

Every pstack skill that spawns a child reads this file at task start and passes
the role's `provider` / `model` / `reasoning_effort` on the `pstack_agent` call.
`/setup-pstack` writes and migrates it.
