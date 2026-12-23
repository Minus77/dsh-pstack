---
name: swarm
description: "Fan out N parallel workers, drain them, and return one report. Use for /swarm, 'swarm this', or parallel coverage, races, gauntlets, and exploration."
---

# Swarm

## Start

Open a todolist with `todo_write`, one entry per phase, before launching anything.

1. Frame
2. Fan out
3. Aggregate
4. Report

## Phase A: Frame

1. State the done predicate and the artifact or report the swarm must return.
2. Choose the shape. Partition into slices, race N workers on identical briefs, or mix both. For a race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
3. Pick the worker route from the `swarm workers` line in the pstack settings file `~/.agents/pstack-models.md`. If the file or that line is missing, use `inherit-parent`. A value is `inherit-parent` or `<provider>/<model>` with an optional effort token that route advertises. For `inherit-parent`, omit `provider`, `model`, and `reasoning_effort` so every worker runs on the session model. Discover routes with `list_subagent_models`; never pass a model id that did not come from there or from the settings file. If a route is rejected, use `inherit-parent` and say so.
   Every route on the parent's own provider is the same vendor as the parent. Same-vendor fan-out is allowed and still buys independent contexts, but say "same vendor, shared blind spots" wherever the swarm claims independent review. With only one authorized route returned by `list_subagent_models` (including while DSH's Subagent model-selection setting is off), a model race cannot vary vendors: either race identical briefs and say "same vendor, shared blind spots", or switch the shape to slices. Do not claim cross-vendor coverage you do not have. Pick each worker's `reasoning_effort` for the job from the values its route advertises.
4. Give each worker its own writable output when it writes. When workers verify or measure commits, each brief names the exact SHAs. A measurement brief also names the method (sample count, what one sample is, order). The worker records both in its result.

## Phase B: Fan out

Spawn all N workers in one message of `pstack_agent` calls. Each call carries `description`, a self-contained `prompt`, and the worker's `provider` / `model` / `reasoning_effort` — omit all three for `inherit-parent`. Add `cwd` only when the worker must start from a specific checkout. `pstack_agent` runs in the background by default and the completion notice arrives on its own, so do not poll. Above about five workers, or for a scripted fan-out, build the fan-out with the `workflow` tool instead of hand-spawning.

No field gives a child its own worktree. When a worker needs one, run `git worktree add <path>` yourself and put the absolute path in the brief. Workers run on this computer, so the isolation is the worktree or output path you hand them.

If `pstack_agent` is not mounted, use the `subagent` tool with the same briefs. It cannot select a model, so a race across routes degrades to a race across briefs; say so. If the session has no subagent tool at all, run the workers yourself, one after another, and report that the fan-out did not happen.

Every brief stands alone. Include the goal, scope, exact slice or race arm, how to verify, and what to report. Reports use `PASS`, `ISSUES`, or `BLOCKED` with evidence. A worker that can prove a defect reports `ISSUES` and lists every issue it can prove, not only the first.

If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate

Read the terminal results. Drop a result that does not record the SHAs and method its brief names, and respawn that worker once. After a second miss, record a gap. A gap does not count as a pass. For coverage, every required slice needs a result. For a race, apply the selection rule declared up front. Use first pass, rank all, or best-of. Do not paste raw worker dumps.

## Phase D: Report

Return one consolidated in-chat report with a result table, issue one-liners, gaps or dropouts, and the race rule when used. When the workers were the same vendor, say "same vendor, shared blind spots" once.
