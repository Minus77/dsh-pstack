# Final-HEAD real-UI regression

> Historical snapshot for the v0.4.0 release line. The DSH 0.4.0-rc.2 rerun with the version-aware composer layout is in [dsh-040.md](./dsh-040.md).

Run after the comment review and after `v0.4.0` was tagged, on commit `7205df0`. This closes the review gap where the post-refactor client had only been re-smoked on 0.3.0-rc.4. Each line below is the raw summary printed by the local harness script; the web servers and browser sessions were stopped afterwards.

Setup: npm-installed DSH runtimes under `.verify/runtimes/`, Node 24.24.0, `agent-browser 0.39.0`, viewport 1280x800. The `0.2.2-rc.5` and `0.3.0-rc.5` runs replay the durable v4 logs written by the 0.3.0-rc.4 live turns; no model turn ran on those runtimes. `0.3.0-rc.4` used the English-locale isolated home. The pre-fix exploratory report is `multiversion-ui.md`.

Checks per runtime: blank session has no tab and no page errors; entering the seeded playbook session adds the `pstack` tab with no page errors; clicking it renders title, phase rail/steps, run trace, the `1.0k`-token child and verification gates; leaving for a new session removes the tab with no page errors; entering the direct `/how` session adds the tab; clicking it renders the direct-skill banner, trace and the `3.4k`-token child; leaving for a new session removes the tab with no page errors.

## DSH 0.2.2-rc.5

```text
runtime=022 head=7205df0
blank errors=0 tabs="[]"
enter-playbook errors=0 tabs="[\"对话\",\"轨迹\",\"pstack\"]"
playbook-tab errors=0 render="{\"title\":true,\"steps\":true,\"trace\":true,\"childTokens\":true,\"gates\":true}"
leave-playbook-for-new errors=0 tabs="[]"
enter-direct errors=0 tabs="[\"对话\",\"轨迹\",\"pstack\"]"
direct-tab errors=0 render="{\"title\":true,\"direct\":true,\"trace\":true,\"childTokens\":true}"
leave-direct-for-new errors=0 tabs="[]"
```

## DSH 0.3.0-rc.4

```text
runtime=0304 head=7205df0
blank errors=0 tabs="[]"
enter-playbook errors=0 tabs="[\"Chat\",\"Trajectory\",\"pstack\"]"
playbook-tab errors=0 render="{\"title\":true,\"steps\":true,\"trace\":true,\"childTokens\":true,\"gates\":true}"
leave-playbook-for-new errors=0 tabs="[]"
enter-direct errors=0 tabs="[\"Chat\",\"Trajectory\",\"pstack\"]"
direct-tab errors=0 render="{\"title\":true,\"direct\":true,\"trace\":true,\"childTokens\":true}"
leave-direct-for-new errors=0 tabs="[]"
```

## DSH 0.3.0-rc.5

```text
runtime=0305 head=7205df0
blank errors=0 tabs="[]"
enter-playbook errors=0 tabs="[\"对话\",\"轨迹\",\"pstack\"]"
playbook-tab errors=0 render="{\"title\":true,\"steps\":true,\"trace\":true,\"childTokens\":true,\"gates\":true}"
leave-playbook-for-new errors=0 tabs="[]"
enter-direct errors=0 tabs="[\"对话\",\"轨迹\",\"pstack\"]"
direct-tab errors=0 render="{\"title\":true,\"direct\":true,\"trace\":true,\"childTokens\":true}"
leave-direct-for-new errors=0 tabs="[]"
```

## Limits

- `0.2.3-alpha.4` remains covered by the compatibility gate and CI only; it has no live Web UI run.
- The older-runtime runs replay durable logs written on 0.3.0-rc.4. Live model streaming, new `pstack_agent` creation and running-state transitions on 0.2.2-rc.5 or 0.3.0-rc.5 were not exercised.
- The 0.2.2 fix is a one-macrotask reconciliation delay for DSH's synchronous `refreshViews()`; the UI checks above measure the error count and rendered DOM, not a formal race-freedom proof.
- All authors, the E2E operator and the trail reviewer share one provider route: same vendor, shared blind spots.
