> **Exploratory report on the pre-fix client.** The result table below records two uncaught 0.2.2 page errors before the deferral fix. The lead addendum at the end records the fix; clean post-review runs on final commit `7205df0` are in `e2e-final-head.md`.

# Multi-version DSH web verification: @minus77/pstack-dsh

Date: 2026-12-23 (Asia/Shanghai)
Scope: prove the local `@minus77/pstack-dsh` checkout loads into DSH 0.2.2-rc.5 and 0.3.0-rc.5, and its read-only pstack execution view renders from real durable session projections in the real web UI.
No tracked files were modified. All writes are under `.verify/e2e-multiversion/` (gitignored). Servers and browser sessions were stopped after capture.

## Result summary

| Runtime | Web boots | Tab absent on blank | Tab present on seeded pstack session | Renders title, playbook/direct cards, run trace, agent formation | Uncaught page errors | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| 0.2.2-rc.5 | PASS | PASS | PASS | PASS (both `/poteto-mode` playbook and `/how` direct sessions) | **FAIL: 2 page errors** on session switches where the pstack tab enters/leaves the tab list | **RENDER PASS / CONSOLE FAIL** (not a clean full pass under the stated bar) |
| 0.3.0-rc.5 | PASS | PASS | PASS | PASS (both `/poteto-mode` playbook and `/how` direct sessions) | PASS: 0 at every step, including reload | **PASS** |

Both versions were exercised with `agent-browser 0.39.0` against the real web UI served by the installed npm runtime under Node 24.24.0. No live model turn was needed or run; the seeded sessions replay durable v4 logs written by the lead's isolated rc.4 verification.

## Test fixture and setup

Each runtime got an isolated `DSH_HOME` under `.verify/e2e-multiversion/<version>/home`.

- Profile: `home/profiles/web/package.json` declares bundles `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `@minus77/pstack-dsh`, and dependency `"@minus77/pstack-dsh": "link:<repo>"`.
- Symlink: `home/profiles/web/node_modules/@minus77/pstack-dsh -> <repo>`.
- Session data copied from the lead's isolated `.verify/home`: `sessions/` (all logs) and `storages/workspace.json` only. No credentials were copied from the real `~/.dsh`; the DSH runtimes created their own placeholder files. No project cache was copied, so projections were folded fresh from the durable logs.
- Seeded sessions (cwd `~/Documents/deepseek-harness/default-workspace`):
  - `session-95814bc3-3036-49ec-9586-55e7750bb77a` — playbook run: user `/poteto-mode`, `todo_write` with 4 steps (`Inspect README`, `Run tests`, `Review the diff`, `Open a PR`), `pstack_agent` child `df8b8877-793e-4430-953a-5ef8b6708eac` (`poteto-agent`).
  - `session-fc7a0445-226c-4518-b27d-afef52f3b0e2` — direct run: user `/how`, `pstack_agent` child `05ab0cd4-3467-430d-8af5-e6b83a8f330f` (`poteto-agent`).
  - `session-fa7fbb58-436c-4126-8703-da0e1cac8e92` — plain/blank session: 5 events, no turns or tools.

### Node and boot commands

```bash
# Node 24 used for both runtimes (cached by npx node@24); --version = v24.24.0
NODE24="$PWD/.npm-cache/_npx/387698761821791d/node_modules/node/bin/node"

# 0.2.2-rc.5 (port chosen by OS: 54462)
DSH_HOME="$PWD/.verify/e2e-multiversion/0.2.2-rc.5/home" \
  "$NODE24" .verify/runtimes/0.2.2-rc.5/node_modules/@deepseek-ai/dsh/lib/bin.js \
  --profile web --no-open --port 0
# stdout: dsh web: http://127.0.0.1:54462/?token=<ephemeral>   (saved in 0.2.2-rc.5/web.log)

# 0.3.0-rc.5 (port chosen by OS: 55280)
DSH_HOME="$PWD/.verify/e2e-multiversion/0.3.0-rc.5/home" \
  "$NODE24" .verify/runtimes/0.3.0-rc.5/node_modules/@deepseek-ai/dsh/lib/bin.js \
  --profile web --no-open --port 0
# stdout: dsh web: http://127.0.0.1:55280/?token=<ephemeral>   (saved in 0.3.0-rc.5/web.log)
```

Both hosts booted cleanly; the only host log line was the printed URL. `web.log` and `web.pid` are kept per directory.

```bash
# Browser driving (unique sessions; lead's pstack-verify-lead was never used)
export AGENT_BROWSER_SESSION=pstack-mv-022-final   # 0.2.2-rc.5 clean run
# export AGENT_BROWSER_SESSION=pstack-mv-0305      # 0.3.0-rc.5 run
agent-browser open "$URL"
agent-browser snapshot > <snapshot.txt>
agent-browser click @<ref>
agent-browser errors --json
agent-browser console --json
agent-browser eval "JSON.stringify({...})"
agent-browser screenshot <path.png>
```

## 0.3.0-rc.5 — PASS

Evidence directory: `.verify/e2e-multiversion/0.3.0-rc.5/`

- Boot: `web.log` has only the URL; page title `DeepSeek Harness`.
- Blank:
  - Initial `新会话` (fresh browser storage, after closing first-run dialogs): `tabs=[]`, `pstack=false`, `errorCount=0`. Screenshot `01-blank-session-no-pstack-tab.png`; snapshot `03-blank-session-snapshot.txt`.
  - Persisted plain session `session-fa7fbb58...` after clicking it: `tabs=[]`, `pstack=false`, `errorCount=0`. Screenshot `05-plain-seeded-no-pstack-tab.png`; snapshot `08-plain-seeded-snapshot.txt`.
- Seeded playbook session `session-95814bc3...`: clicking the tree item switches current session to it and tabs become `["对话","轨迹","pstack"]`; `errorCount=0`. After clicking the `pstack` tab, snapshot `05-pstack-playbook-snapshot.txt` shows:
  - Title: `pstack 执行视图`, status `空闲`, `pstack 已启动`, subtitle `本会话的 playbook 流程、执行轨迹、委派编队与数据`.
  - Phase rail: `触发 /poteto-mode`, `选 Playbook / 22 个玩法`, `执行 / 步骤 + 子代理`, `验证 / 测试 · 评审 · 基准`, `交付 / PR · 合并`.
  - `Playbook 步骤 2 / 4 · 50%`: `Inspect README`, `Run tests`, `Review the diff`, `Open a PR`.
  - `执行轨迹 2 条`: `触发 /poteto-mode 20:19:48`, `委派 查明 pstack tab 出现条件 · poteto-agent 20:43:32`.
  - `Agent 编队 1 个子代理`: parent `仓库说明与最小验证建议 / 父会话 / 10.2k tokens / 已结束`; child `查明 pstack tab 出现条件 / pstack_agent · poteto-agent / 1.0k tokens / 已结束`.
  - `验证门禁 1 / 2`: `Run tests`, `Review the diff`.
  - Session data tiles present (`上下文 50.0k / 1.00M (5%)`, `输出 token 10.2k`, `输入 token 444.5k`, `轮次 / 步骤 4 / 11`, `模型耗时 2.5m`, `工具耗时 624ms`).
  - Screenshots: `02-pstack-tab-playbook-view.png` (upper cards), `03-pstack-tab-playbook-lower.png` (scrolled to show agent child and verification gates).
- Seeded direct session `session-fc7a0445...`: clicking the tree item gives tabs `["对话","轨迹","pstack"]`, `errorCount=0`; clicking `pstack` renders (snapshot `07-pstack-direct-snapshot.txt`):
  - Title `pstack 执行视图`, `pstack 已启动`, card `单独技能调用` with `/how` (body explains this session started with a pstack slash command/skill/agent, not a playbook).
  - `执行轨迹 2 条`: `触发 /how 19:57:58`, `委派 识别当前仓库是什么 · poteto-agent 19:58:04`.
  - `Agent 编队 1 个子代理`: parent `询问仓库内容简介 / 父会话 / 805 tokens / 已结束`; child `识别当前仓库是什么 / pstack_agent · poteto-agent / 3.4k tokens / 已结束`.
  - Screenshot `04-pstack-tab-direct-how.png`.
- Re-entering playbook session and reloading the page kept `pstack` selected and rendered, `errorCount=0` (`06-pstack-after-reload.png`).
- `final-page-errors.json`: `errors: []`; `console.json`: `messages: []`; `final-state.json`: tabs `对话/轨迹/pstack(selected)`, `pstackRendered=true`, `trace=true`, `agentFormation=true`.
- `pstack-client-module-resource.json`: browser resource entries include the served `/plugins/??...` bundle containing `@minus77/pstack-dsh` (`pstackClientModuleLoaded=true`), confirming the client module was shipped and loaded from the local link.

## 0.2.2-rc.5 — RENDER PASS / CONSOLE FAIL

Evidence directory: `.verify/e2e-multiversion/0.2.2-rc.5/` (clean run `browser-run.log`; screenshots `final-*.png`). An earlier independent browser session (`pstack-mv-e2e`) produced the same renders in `04-pstack-tab-playbook-view.png`, `05-pstack-tab-playbook-lower.png`, `06-pstack-tab-direct-how.png`, with `03-blank-session-no-pstack-tab.png` and `07-plain-seeded-no-pstack-tab.png`.

### What passes

- Boot: `web.log` only prints the URL.
- Blank:
  - Fresh `新会话`: `tabs=[]`, `pstack=false`, `errorCount=0` (`final-01-blank-new-session.png`; `browser-run.log`).
  - Persisted plain session `session-fa7fbb58...` in the earlier browser session: `tabs=[]`, `pstackText=0`, screenshot `07-plain-seeded-no-pstack-tab.png` / snapshot `snapshot-plain-seeded.txt`.
- Seeded playbook session `session-95814bc3...`: clicking it gives tabs `["对话","轨迹","pstack"]`; clicking `pstack` renders, from snapshot `final-playbook-pstack.txt`:
  - `pstack 执行视图`, `空闲`, `pstack 已启动`, phase rail `触发 /poteto-mode` … `交付 / PR · 合并`.
  - `Playbook 步骤 2 / 4 · 50%` with `Inspect README`, `Run tests`, `Review the diff`, `Open a PR`.
  - `执行轨迹 2 条`: `触发 /poteto-mode 20:19:48`, `委派 查明 pstack tab 出现条件 · poteto-agent 20:43:32`.
  - `Agent 编队 1 个子代理`: parent `仓库说明与最小验证建议 / 父会话 / 10.2k tokens / 已结束`, child `查明 pstack tab 出现条件 / pstack_agent · poteto-agent / 1.0k tokens / 已结束`.
  - `验证门禁 1 / 2`: `Run tests`, `Review the diff`.
  - Same session data tiles as rc.5 (context `50.0k / 1.00M (5%)`, output `10.2k`, input `444.5k`, turns `4 / 11`, LLM `2.5m`, tools `624ms`).
  - Screenshots: `final-02-playbook-pstack-upper.png`, `final-03-playbook-pstack-lower.png`.
- Seeded direct session `session-fc7a0445...`: switching to it keeps tabs `["对话","轨迹","pstack"]`; clicking `pstack` renders, from snapshot `final-direct-pstack.txt`:
  - `pstack 执行视图`, `单独技能调用` card with `/how`.
  - `执行轨迹 2 条`: `触发 /how 19:57:58`, `委派 识别当前仓库是什么 · poteto-agent 19:58:04`.
  - `Agent 编队 1 个子代理`: parent `询问仓库内容简介 / 父会话 / 805 tokens / 已结束`, child `识别当前仓库是什么 / pstack_agent · poteto-agent / 3.4k tokens / 已结束`.
  - Screenshot `final-04-direct-pstack.png`.
- Leaving the pstack session for `新建会话` removes the tab (`tabs=[]`, `pstackRendered=false`, `final-05-blank-after-leaving-pstack.png`).
- `pstack-client-module-resource.json`: served plugin bundle includes `@minus77/pstack-dsh` (`pstackClientModuleLoaded=true`).

### What fails: uncaught page errors on tab registration/unregistration

`agent-browser errors` (page error buffer) captured exactly 2 uncaught exceptions in the clean run (`final-page-errors.json`, compact `final-page-errors.txt`):

1. After clicking the seeded playbook session from a fresh `新会话` (outgoing session `session-110e1f9a-c1e0-47e5-ad15-58f794f47461`):
   `Error: uiConversation.binding: unknown session "session-110e1f9a-c1e0-47e5-ad15-58f794f47461"`
2. After clicking `新建会话` from the direct pstack session (outgoing session `session-fc7a0445-226c-4518-b27d-afef52f3b0e2`):
   `Error: uiConversation.binding: unknown session "session-fc7a0445-226c-4518-b27d-afef52f3b0e2"`

Both have the same stack (full URLs shortened here; raw text in the JSON/TXT files):

```
at UiConversation.binding (<plugins-bundle>)
at activateView (<plugins-bundle>)
at restoreView (<plugins-bundle>)
at refreshViews (<plugins-bundle>)
at AN.flush (http://127.0.0.1:54462/assets/index-Ciz7DZxv.js:120:117191)
at http://127.0.0.1:54462/assets/index-Ciz7DZxv.js:120:116991
```

Timing measured in the clean run (`browser-run.log`):

- blank new session: `errorCount=0`
- click playbook session (pstack tab registers): `errorCount=1` (error for outgoing blank session)
- click `pstack` tab: `errorCount=1` (no new error)
- switch playbook → direct (both pstack-active, slot list unchanged): `errorCount=1` (no new error)
- click `pstack` tab: `errorCount=1` (no new error)
- click `新建会话` (pstack tab unregisters): `errorCount=2` (+1 error for outgoing direct session)

The same pattern reproduced in two additional browser sessions on this runtime: the probe session `pstack-mv-probe` (`probe-*.txt`) showed error for the outgoing blank `session-110e...` on first switch and for the outgoing direct `session-fc7a...` when leaving for a new session, with no new error on tab click or reload. An earlier run (`page-errors.json`, `page-errors-after-reload.json`) had accumulated 3 errors across its switches. `agent-browser console --json` shows 0 console messages (`final-console.json`); the exceptions are in the page-error buffer, not console.log output. The host log has no error.

### Isolation control (0.2.2-rc.5 without pstack)

`.verify/e2e-multiversion/0.2.2-rc.5-control/` is an identical throwaway home seeded from the same sessions/workspace, but its web profile bundles only `@deepseek-ai/dsh-base` and `@deepseek-ai/dsh-web-app` (no pstack plugin), booted with the same Node and runtime command (port 55090, `web.log`).

- Browser session `pstack-mv-control`: switching fresh `新会话` → persisted plain → playbook → direct, reloading, then direct → new session produced `errorCount=0` at every checkpoint (`browser-run.log`, `final-page-errors.json`). Tabs were only `["对话","轨迹"]` (no pstack plugin, so no dynamic conversation.view).
- Conclusion (measured): the errors are not caused by loading the seeded session logs or by the baseline session-switch path alone. They appear only when `@minus77/pstack-dsh` is installed and the pstack tab's `conversation.view` slot is registered/unregistered during a session switch.
- Likely mechanism (inferred from stack + source, not patched): `client.js` lines 741-747 register/dispose the `conversation.view` slot lazily when `pstackActivity.active` flips; DSH 0.2.2-rc.5 `dsh-client-ui-conversation/src/client/apply.ts` `refreshViews()` (lines 244-254) subscribes to slot changes and iterates its `bindings` set calling `restoreView` → `activateView` → `uiConversation.binding(sessionId)`, which throws `unknown session` in `conversation/assembly.ts:263` for a binding whose session has just been unbound during the switch. 0.3.0-rc.5 has the same `refreshViews` text but did not emit the error in this flow.

### Blockers / caveats

- **0.2.2-rc.5 clean-console criterion is not met.** Functional rendering works and no visible crash/failure was observed; the tab appears/disappears and renders correctly. But a strict "no uncaught page errors" gate fails with the two `uiConversation.binding: unknown session` exceptions above. No fix was attempted because tracked files must not be modified; treat 0.2.2-rc.5 as render-pass / console-fail unless the lead explicitly accepts these errors or fixes the lazy slot registration timing.
- **No live turns on old runtimes.** Verification is UI load + rendering over durable rc.4-written v4 session logs. Live model streaming, `/how` or `/poteto-mode` execution, new `pstack_agent` creation, and running-state transitions on 0.2.2-rc.5/0.3.0-rc.5 were not exercised (no tokens spent). Those remain unverified.
- **Locale:** test browser rendered Chinese labels (`pstack 执行视图`, `单独技能调用`, etc.); English label variants were not separately exercised.
- **Concurrency:** other agents changed tracked docs/metadata files in the checkout during this run (`package.json` version/description/scripts at 21:36, after our boots and UI checks). The runtime files this verification loads — `client.js`, `lib/index.js`, `lib/projection.js`, `cordis.patch.yml` — were unchanged during the run (mtimes before 21:07 and absent from `git status`). Our own writes were confined to `.verify/e2e-multiversion/`.
- Servers on 54462, 55090, 55280 were stopped; browser sessions `pstack-mv-*` were closed. The printed URLs/tokens are ephemeral.

## Evidence index

- `0.2.2-rc.5/final-02-playbook-pstack-upper.png`, `final-03-playbook-pstack-lower.png`, `final-04-direct-pstack.png`, `final-01-blank-new-session.png`, `final-05-blank-after-leaving-pstack.png`
- `0.2.2-rc.5/final-playbook-pstack.txt`, `final-direct-pstack.txt`, `final-playbook-conversation.txt`, `final-direct-conversation.txt`, `browser-run.log`, `final-page-errors.json`, `final-page-errors.txt`, `final-state.json`, `final-console.json`, `pstack-client-module-resource.json`, `web.log`
- `0.2.2-rc.5/04-pstack-tab-playbook-view.png`, `05-pstack-tab-playbook-lower.png`, `06-pstack-tab-direct-how.png`, `07-plain-seeded-no-pstack-tab.png` (earlier independent browser session)
- `0.2.2-rc.5-control/browser-run.log`, `final-page-errors.json`, `web.log`, `01-initial-snapshot.txt`, `02-after-click-session.txt`, `03-after-second-session.txt`, `04-current.txt`
- `0.3.0-rc.5/01-blank-session-no-pstack-tab.png`, `02-pstack-tab-playbook-view.png`, `03-pstack-tab-playbook-lower.png`, `04-pstack-tab-direct-how.png`, `05-plain-seeded-no-pstack-tab.png`, `06-pstack-after-reload.png`
- `0.3.0-rc.5/05-pstack-playbook-snapshot.txt`, `07-pstack-direct-snapshot.txt`, `03-blank-session-snapshot.txt`, `08-plain-seeded-snapshot.txt`, `04-playbook-session-snapshot.txt`, `06-direct-session-snapshot.txt`, `final-page-errors.json`, `final-state.json`, `console.json`, `pstack-client-module-resource.json`, `web.log`

## Lead addendum: 0.2.2 session-switch fix (after this report)

The report above records the client before the fix. After it, the lead changed `client.js` so the `conversation.view` slot entry is registered or disposed one macrotask after a Session switch, letting DSH 0.2.2 finish dropping the outgoing binding before its `refreshViews()` runs. A unit test, "slot changes wait for the session switch to settle", now covers the deferral.

Manual re-run on the same `0.2.2-rc.5` home with a fresh browser session (`pstack-fix-022-final`, viewport 1280x800):

- blank new session: `tabs=[]`, page errors 0.
- click the playbook session: `tabs=["对话","轨迹","pstack"]`, page errors 0.
- click its pstack tab: title, `Playbook 步骤`, `执行轨迹`, child `1.0k` tokens and `验证门禁` all present; page errors 0.
- click "新建会话": `tabs=[]`, page errors 0.
- click the direct `/how` session: `tabs=["对话","轨迹","pstack"]`, page errors 0.
- click its pstack tab: title, `单独技能调用`, `执行轨迹` and child `3.4k` tokens present; page errors 0.
- click "新建会话" again: `tabs=[]`, page errors 0.
- re-enter the playbook session and click its pstack tab again: title, steps, trace, child `1.0k` tokens and gates present; page errors 0.

Regression re-runs with the deferred client:

- `0.3.0-rc.5` with the same seeded home (`pstack-fix-0305`): entering playbook and direct sessions produced 0 page errors; the playbook tab rendered title, steps, trace, `1.0k` child tokens and gates; leaving for a new session produced 0 page errors and `tabs=[]`.
- `0.3.0-rc.4` with the lead's isolated home (English locale, `pstack-fix-0304`): playbook entry, pstack tab render and leave-for-new produced 0 page errors; the tab rendered title, steps, trace, `1.0k` child tokens and gates.

The raw local logs are under `.verify/e2e-multiversion/`; `docs/screenshots/` contains the refreshed real-UI captures from the 0.3.0-rc.4 run.

The addendum above was written on the client before the final comment-review cleanup. The clean re-runs after that cleanup are in `e2e-final-head.md`: all three runtimes reported 0 page errors and the expected rendered cards on final commit `7205df0`.
