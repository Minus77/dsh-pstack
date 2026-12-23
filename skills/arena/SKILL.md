---
name: arena
description: "Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
---

# Arena

Open a todolist with `todo_write`, one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify), before launching anything.

An arena outlives one turn: candidates run in the background while you read. Open a goal with `create_goal` when the arena starts and keep it current with `update_goal` so the arena survives continuation rounds. When a candidate is an external job on a clock, `schedule_create` a check-in prompt with an rrule that fires while the work is in flight. Never sleep-loop.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.
3. Pick the runners from the `arena runners` line in the pstack settings file `~/.agents/pstack-models.md`. The shipped default is three `inherit-parent` seats. The list length is the fan-out. A value is `inherit-parent` or `<provider>/<model>` with an optional effort token that route advertises. For `inherit-parent`, omit `provider`, `model`, and `reasoning_effort` so the candidate runs on the session model. Discover routes with `list_subagent_models`; never pass a model id that did not come from there or from the settings file. If the file or the line is missing, run three `inherit-parent` seats. If a route is rejected, rerun that seat as `inherit-parent` and say so. Keep at least two runners; if you cannot, drop a seat and say so.
   Every route on the parent's own provider is the same vendor as the parent. Same-vendor fan-out is allowed and still buys independent contexts, but say "same vendor, shared blind spots" in the synthesis note whenever the panel claims independent judgment. Spawn more for multiple design directions, and repeat one route when the work is generation-bound, not judgment-sensitive. Pick each candidate's `reasoning_effort` from the values its route advertises.
4. Give each candidate its own output location (a `git worktree add` where possible, otherwise `/tmp/arena-<slug>/candidate-<n>/`), per the **separate-before-serializing-shared-state** principle skill.

## Phase B: Fan out

Spawn all N candidates in one message of `pstack_agent` calls, each with `description`, the full `prompt` (the task, the path to the shared grounding, its own output path, and instructions to produce the artifact and a short rationale naming the alternatives it considered and what it rejected), and the runner's `provider` / `model` / `reasoning_effort` from step 3. Add `cwd` when the candidate must start in its own directory. `pstack_agent` runs in the background by default and the completion notice arrives on its own, so do not poll. Above about five candidates, build the fan-out with the `workflow` tool instead of hand-spawning.

If `pstack_agent` is not mounted, use the `subagent` tool with the same briefs. It takes no `agent_preset` and cannot select a model, so every seat inherits the session route; say so.

If a candidate produces no output, proceed with N-1 and note the dropout.

## Phase C: Cross-judge

After all Phase B candidates complete, read the `arena cross-judge pool` line in `~/.agents/pstack-models.md`. A judge is never from the parent's vendor, and `inherit-parent` never judges.

- **More than one authorized route returned by `list_subagent_models`, at least one on a vendor other than the parent's:** spawn one judge with `pstack_agent` on the first pool entry whose provider differs from the parent's, saying "do not modify files" in the prompt and checking `git status` after it returns. While you read in Phase D, the judge scores each candidate, by path label, on each rubric criterion and recommends a base.
- **Only one authorized route (including while DSH's Subagent model-selection setting is off), or no eligible seat:** skip the judge and print one line `Skipped in DSH: cross-vendor judge (only one provider route).` The parent session is the only judge. Do not fake a cross-vendor verdict.

If the settings file or the line is missing, treat it as the single-route case. If the judge drops out, treat it as the single-route case and say so.

## Phase D: Pick a base

Read every candidate end to end before picking. Score each against the rubric criterion by criterion, not on holistic feel, and compare with the cross-judge when Phase C ran one. When Phase C skipped the judge, your score is the only score; do not manufacture a second opinion. Agreement on the base confirms the pick. Disagreement means one of you is biased or the rubric was ambiguous. Read both rationales before deciding.

Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the cleaner boundary or smaller API, per the **laziness-protocol** principle skill.

## Phase E: Graft

Walk each losing candidate once more for what is worth porting into the base, usually one or two things per candidate, not most of it. Fold each graft in by hand, per the **redesign-from-first-principles** principle skill, so the result stays coherent under one mental model. Don't paste mechanically.

If the candidates converge on one shape, that is strong agreement. Note it and ship the consensus shape. No graft is needed. If they wildly diverge, Phase A was under-specified. Reframe and re-run rather than averaging the divergence.

## Phase F: Verify

Verify the synthesized artifact like any other output, per the **prove-it-works** principle skill. If verification finds a problem the arena missed, either Phase A was wrong (re-frame and re-run) or a candidate caught it and you missed the graft (go back to Phase E). Don't paper over it.

## Outputs

One synthesized artifact, with a short synthesis note alongside naming the base and why, the cross-judge's verdict or the `Skipped in DSH` line that replaced it, each graft with its source candidate, what was rejected and why, any convergence or dropouts, and the verification result.
