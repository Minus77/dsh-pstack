# pstack-dsh 设计文档

- 状态：已批准（2026-12-07，用户确认）
- 日期：2026-12-07
- 仓库：https://github.com/Minus77/dsh-pstack
- 方向：方案 B —— 独立重做（不引用 `aa2246740/pstack-dsh` 的代码或文案）
- 来源：`backnotprop/pstack`（`cursor/plugins/pstack` 的镜像）v0.15.51，MIT © Lauren Tan

## 1. 意图与为什么

pstack 是 poteto 的一套"反 slop"工程纪律：60 个技能、22 个 playbook、24 条原则，靠 Markdown 指令组织，本身不含运行时代码。它按 Cursor 的工具名、模型 slug、子代理类型和自动化能力写成，直接搬进 DeepSeek Harness（DSH）会让模型照抄无效指令（`~/.cursor/rules`、`subagent_type: poteto-agent`、`claude-opus-5-5-xhigh-fast`）。

这个移植的目标：**让 pstack 的纪律在 DSH 上原样生效，调用层全部 DSH 原生**，并且以后上游更新时能检测出改了什么、需要重写哪几个文件。

## 2. 目标 / 非目标 / 反目标

### 目标

1. 60 个技能、22 个 playbook、24 条原则全部可用，用户 `/<name>` 触发；正文为 DSH 原生，不残留 Cursor 名词与路径。
2. 19 个热路径技能进入 DSH skill catalog，模型可以用 `skill` 工具加载；其余技能保持零 catalog 成本。
3. `poteto-agent` / `comment-sicko` 两个命名子代理通过 **agent preset + `pstack_agent` 工具**选择，而不是 prompt 前缀约定。
4. 每个角色的模型/推理档位沿用 pstack 机制，配置改为 DSH 词汇（`provider/model + reasoning_effort`），默认 `inherit-parent`，无多 provider 时自动降级。
5. 上游变更可检测：`scripts/upstream-report.mjs` 输出自基线以来的逐文件变更；`port/port-map.md` 记录改动映射。
6. Cursor 残留可验证：`scripts/lint-no-cursor-terms.mjs` 作为门禁。
7. 一条命令安装（`plugin_manager install_bundle` 指向本地目录，或 DSH 插件管理器输入 `github:Minus77/dsh-pstack#v0.1.0`），无需构建步骤。

### 非目标

- npm 包名带 scope（`@minus77/pstack-dsh`），0.3.2 起发布；无 scope 的 `pstack-dsh` 属于 aa2246740 的移植，不可混装。
- 不移植 `automations/benny`（Cursor Automations 运行时专属），不移植 `mirror-assets`、`docs/guide` 图片、`.cursor-plugin/`、`SYNC-LOG.md`。
- v0.1 不做 GUI 设置页；模型配置用文件（`~/.agents/pstack-models.md`）。GUI 留到 v0.2。
- 不改用户 profile，不在交付流程里自动安装 bundle；端到端安装由用户点一次。
- 不复制 `aa2246740/pstack-dsh` 的代码或文档文案；DSH 事实只从官方包 README/源码取。

### 反目标（即使功能"能跑"也算失败）

- 模型读到旧 SKILL.md 里的 Cursor 指令并照做。
- 60 个技能全进 catalog，导致每次请求多几千 token。
- 与上游永久分叉到无法对比，无法回答"上游又改了什么"。
- 两套并存的子代理机制（preset + prompt 前缀）互相打架。

## 3. 约束与事实

以下事实来自本机 DSH `0.2.2-rc.5` 的安装包与文档，已核对：

| 事实 | 内容 |
|---|---|
| DSH 版本 | `0.2.2-rc.5`，Desktop profile `desktop` |
| bundle 安装 | `package.json` 的 `dsh.bundle.patch` + `plugin_manager install_bundle <绝对目录>`；不写 profile 文件、不跑 pnpm |
| 技能格式 | `<root>/<name>/SKILL.md`；frontmatter 必填 kebab-case `name` + `description`，可选 `whenToUse`、`metadata`、`disable-model-invocation`、`user-invocable` |
| 技能分层 | `dsh-skill` 注册表是 host + per-scope 分层；host 层 provider（仓库插件）对每个 preset 的 scope 链可见 |
| 用户触发 | 用户输入里的 `/name` 会注入该技能正文；`disable-model-invocation: true` 只保留用户入口 |
| 模型触发 | `skill` 工具只加载 `modelInvocable: true` 的技能；catalog 是 durable 消息，按 description 计 token |
| 工具面 | 标准 preset 提供 read/write/edit/glob/grep/bash/job_*/skill/present/todo_write/ask_user_question/subagent/subagent_fork/workflow/list_agents/send_message/wait_agent/schedule_*/create_goal/web_fetch/plugin_manager 等 |
| 子代理 | `subagent` 工具参数：`name`/`description`/`prompt`/`cwd`/`provider`/`model`/`reasoning_effort`；后台运行、完成通知；`send_message`/`list_agents` 管理 |
| 子代理预设 | `dsh-tool-subagent` 配置支持 `agentPreset`（默认预设）与 `allowedAgentPresets`（模型可选 `agent_preset`）；仅 in-process spawn 支持 |
| 模型路由 | 本机只有 `opencode-go/deepseek-v4.1-flash` 一条路由；`list_subagent_models` 暴露 provider/model/efforts |
| 会话日志 | `~/.dsh/sessions/<workspace-slug>/<session-id>/session.v4.jsonl.zstd`，workspace-slug 为绝对路径中 `/` 与 `.` 换 `-` 并包 `--`；zstd 压缩 |
| 上游快照 | `backnotprop/pstack` 分支 `main`，commit `8dc8b6a4d148e04599f0f09ea5043e7a8f87a343`（2026-12-21，plugin.json `0.15.51`；2026-12-23 同步）；该树 165 个 `.md` / 7771 行、共 714 个文件。**这是 vendoring 与 `upstream.json.baseCommit` 的唯一基线**。§8 批次 2 与 §12 第 8 条中的 `bbbb41f`（2026-12-06，164 个 `.md` / 7624 行、713 个文件）是 v0.1.0 首次导入时的历史记录 |
| 许可 | 上游 MIT © Lauren Tan；本仓 MIT © Lewis Wu；MIT 要求保留上游版权声明 |
| npm | `pstack-dsh` 已被占用 → 包名 `@minus77/pstack-dsh`（本地安装不需要 npm 上存在该 scope） |
| 运行时 | Node 26 可用；bundle 自带依赖需在 `dependencies` 声明（用 `yaml@^2` 解析 frontmatter） |

## 4. 方案选择

| 方案 | 做法 | 结论 |
|---|---|---|
| A 基线与增量 | 以 `aa2246740/pstack-dsh@0.2.6` 为基线（squash 导入）在其上增量 | 已确认过的备选；用户最终否决，避免继承他人架构、两套 spawn 机制并存 |
| **B 独立重做** | 从 `backnotprop/pstack` 原样导入，按本设计改写 | **选中**：完全按前 3 轮决策，历史干净 |
| C 不自建 | 直接用现有 port，仓库只放配置/评测 | 否决：用户要自己的可维护仓库 |

B 的代价是工作量大（约 5.4k 行英文正文 + 插件代码），通过"批次化 commit + 6 个并行 worker + lint 门禁"控制风险。

## 5. 产物形态

### 5.1 目录结构

```
pstack-dsh/
├── package.json            # 名字 @minus77/pstack-dsh，dsh.bundle.patch 指向 cordis.patch.yml
├── cordis.patch.yml        # host 层：技能 provider + pstack_agent 工具 + 两个 preset 声明
├── lib/
│   └── index.js            # host 技能 provider（列目录、解析 frontmatter、按 invocation 下发）
├── skills/                 # 60 个技能目录（含 poteto-mode 的 playbooks/references/scripts/worker.md）
├── agents/                 # poteto-agent.md / comment-sicko.md（两个 preset persona 的文本来源，DSH 化后保留）
├── docs/
│   ├── design.md           # 本文档
│   ├── harness/dsh.md      # 改写契约 + 使用时映射（面向 agent）
│   └── guide/              # 上游 11 篇指南（DSH 化）
├── port/
│   ├── port-map.md         # 上游文件 → 本仓文件/改写点 的映射
│   └── lint-allowlist.json # 尚未改写的文件白名单，逐批缩小，v0.1.0 时清空
├── scripts/
│   ├── upstream-report.mjs   # 抓上游、对比基线 commit、输出逐文件变更报告
│   ├── verify-skills.mjs     # 挂载 provider，校验 60 个技能的 name/description/body/相对引用
│   ├── check-dsh-compat.mjs  # 对照本机 DSH 版本与 provider 契约做静态+动态检查
│   └── lint-no-cursor-terms.mjs
├── upstream.json           # { repo, baseCommit, baseVersion, fetchedAt }
├── LICENSE                 # MIT，双版权：Lauren Tan + Lewis Wu
├── NOTICE                  # 来源与镜像链路、aa2246740 移植为事实参考的声明
├── README.md               # 中文为主
├── README_en.md            # 英文
└── CHANGELOG.md
```

### 5.2 package.json 要点

```json
{
  "name": "@minus77/pstack-dsh",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "lib/index.js",
  "exports": { ".": "./lib/index.js", "./package.json": "./package.json" },
  "files": ["lib", "skills", "docs", "cordis.patch.yml", "README.md", "README_en.md", "NOTICE", "LICENSE", "port", "upstream.json"],
  "engines": { "dsh": ">=0.2.2-rc.5 <0.3.0", "node": ">=22" },
  "dependencies": { "yaml": "^2.8.0" },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } },
  "scripts": {
    "verify": "node scripts/verify-skills.mjs",
    "compat": "node scripts/check-dsh-compat.mjs",
    "lint": "node scripts/lint-no-cursor-terms.mjs",
    "check": "npm run verify && npm run compat && npm run lint"
  }
}
```

0.3.2 起去掉 `private: true` 并发布到 npm；安装也可走本地目录或 GitHub tag。

### 5.3 cordis.patch.yml（核心行）

```yaml
- insert:
    # 1. host 技能 provider：注册进 skill 全局层，所有 preset 可见
    - id: pstack-dsh-skills
      name: '@minus77/pstack-dsh'

    # 2. pstack 专用子代理工具：默认 poteto-agent preset，模型可用 agent_preset 选 comment-sicko
    - id: tool-subagent-pstack
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: spawn
        toolName: pstack_agent
        modelSelection: true
        agentPreset: pstack-poteto-agent
        allowedAgentPresets: [pstack-poteto-agent, pstack-comment-sicko]
        maxDepth: 1

    # 3. 两个子代理 preset
    - id: preset-pstack-poteto-agent
      name: '@deepseek-ai/dsh-agent-preset'
      config:
        id: pstack-poteto-agent
        name: pstack poteto-agent
        description: pstack 委派子代理：读 poteto-mode 技能后按 poteto 风格执行任务。仅用于 pstack 的子代理，不作为会话预设。
        order: 90
        plugins: [...见 5.5]

    - id: preset-pstack-comment-sicko
      name: '@deepseek-ai/dsh-agent-preset'
      config:
        id: pstack-comment-sicko
        name: pstack comment-sicko
        description: pstack 只读评论审查子代理，不写文件。
        order: 91
        plugins: [...见 5.5]
```

### 5.4 技能 provider（lib/index.js）

- `export const name = 'pstack-dsh'`，`export const inject = ['skills']`。
- `apply(ctx)` 里 `ctx.skills.registerProvider(factory)`；provider 对象 `{ name, list(options), get(candidate, options) }`。
- 扫描 `<packageRoot>/skills/<dir>/SKILL.md`（只扫一层，与 DSH 发现规则一致）。
- frontmatter 用 `yaml` 解析；`name` 必须等于目录名（kebab-case），`description` 必填。
- invocation 映射：
  - 有 `disable-model-invocation: true` → `{ modelInvocable: false, userInvocable: true }`
  - 有 `user-invocable: false` → 用户不可用
  - 其余 → `true/true`
- 候选带 `source: 'custom'`、`provider: 'pstack-dsh'`、`rank: 550`、`locator: <skill dir>`、`path: <SKILL.md>`；`get` 返回 `resourceBase: { kind: 'directory', path: <skill dir> }` 与当前正文（每次重读，不缓存正文）。

### 5.5 两个 preset 的插件清单

两个 preset 的 persona 文本分别取自 `agents/poteto-agent.md` 与 `agents/comment-sicko.md`（DSH 化：删掉 `is_background`/`model` frontmatter 与 `subagent_type` 引用，保留身份与行为约束）。

poteto-agent（可写代码的委派代理）：

| 行 id | 插件 | 说明 |
|---|---|---|
| persona | `@deepseek-ai/dsh-persona` | prefix：pstack 委派代理身份 + "先读 poteto-mode SKILL.md" 规则 |
| agent-instructions | `@deepseek-ai/dsh-agent-instructions` | 读项目 AGENTS.md |
| time-context | `@deepseek-ai/dsh-time-context` | |
| tool-bash | `@deepseek-ai/dsh-tool-bash` | 非 Windows |
| tool-fs | `@deepseek-ai/dsh-tool-fs` | read/write/edit |
| tool-fs-search | `@deepseek-ai/dsh-tool-fs-search` | glob/grep |
| tool-skill | `@deepseek-ai/dsh-tool-skill` | 加载 19 个热路径技能 |
| tool-todo | `@deepseek-ai/dsh-tool-todo` | |
| tool-jobs | `@deepseek-ai/dsh-tool-jobs` | 长命令 |

comment-sicko（只读审查）：persona + agent-instructions + time-context + tool-fs + tool-fs-search + tool-skill；无 bash/write。persona 写明"只读、不修改文件"，审查结论直接返回。

注：preset 会出现在 DSH 的会话预设列表中，名称带 `pstack` 前缀、描述注明"仅用于 pstack 子代理"，避免误选。

### 5.6 `pstack_agent` 工具

- host 层注册（新 id，web-app 只禁用 `tool-subagent` 等既有 id，不影响它），所有会话可见，模型可见 schema 多一个工具（约 +0.3k token/请求）。
- 调用形态：`pstack_agent({ description, prompt, agent_preset?, provider?, model?, reasoning_effort?, cwd? })`。
- `agent_preset` 缺省 = `pstack-poteto-agent`；`/no-comments` 等审查场景传 `pstack-comment-sicko`。
- 技能正文统一写"用 `pstack_agent`"，不再出现 `subagent_type`。

### 5.7 invocation 策略

上游 60 个技能里 **59 个带 `disable-model-invocation: true`**，只有 `setup-pstack` 没有。本移植的精确规则是：

- **从这 19 个文件删除该键**（变成模型+用户可调用）：`unslop`、`how`、`why`、`architect`、`arena`、`swarm`、`interrogate`、`tdd`、`no-comments`、`technical-writing`、`benchmark-checklist`、`blast-radius`、`figure-it-out`、`show-me-your-work`、`create-verification-skill`、`create-formal-verification-skill`、`maintain-verification-skill`、`maintain-formal-verification-skill`、`statechart`
- **`setup-pstack` 保持原样**（上游就没有该键，模型+用户可调用）
- **其余 40 个保留该键**（仅用户可调用）：`poteto-mode`、24 条 `principle-*`、`ketchup*`、`bro`、`teach`、`poteto-help`、`make-bot-ui` 等
- lint 校验：19 个目标文件不得再出现该键；其余 40 个必须出现该键
- 嵌套引用规则：文中说"the **unslop** skill"时，热路径技能用 `skill` 工具加载；非热路径写"read `<base dir>/../unslop/SKILL.md`"由模型直接用 read 工具读。

### 5.8 模型配置与 setup-pstack

配置文件 `~/.agents/pstack-models.md`（pstack 给"其他 harness"的既有约定，DSH 也能用）：

```text
# pstack model configuration (DeepSeek Harness). One line per role.
# `inherit-parent`: child runs on the session model (omit provider/model/effort).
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

`setup-pstack` 的 DSH 版**不做从零重写，只做最小路径/检测替换**（保留上游的策略与迁移逻辑）：
1. 保留上游 "every other harness" 分支：目标文件本来就是 `~/.agents/pstack-models.md`，无需换路径。
2. 只把"检测可用模型"的实现从 Cursor/Claude Code 的 Task/Agent schema 换成 `list_subagent_models`（provider/model/efforts）。只有一个路由时所有角色写 `inherit-parent`。
3. 保留上游的旧默认迁移、退役 role 清理、effort 阶梯、校验步骤；把 `-xhigh`/`-fast`/`xhigh` 词表换成该 provider 实际声明的 `reasoning_effort` 值。
4. 用 `ask_user_question` 选 budget，写整份文件（无 frontmatter），打印替换了哪些值。
5. 不写 `~/.cursor/rules`、不写 `~/.claude/rules`。

**单 provider 时的面板降级规则**（写进 arena/interrogate/swarm 正文与模板文件）：
- `arena runners` / `interrogate reviewers` / `swarm workers`：`inherit-parent` 照常 fan-out（同模型多候选仍有独立上下文价值），但正文明确写"同一 vendor，盲区不互补"。
- `arena cross-judge pool`：上游规则是 `inherit-parent`/`auto` **永不担任 cross-judge**。只有一条路由时，跳过 cross-judge 并写一行 `Skipped in DSH: cross-vendor judge (only one provider route).`，改由父会话裁决，不伪造跨厂商结论。
- 检测到第二个非父 vendor 路由时，`setup-pstack` 恢复上游的面板语义。

### 5.10 浏览器半边（v0.2）

- `package.json` 增加 `dsh.client`（platform web、immediately、inject conversation 包）、`./client` export 与 `client.js`。
- `client.js` 用浏览器模块表（`window.__ModuleLoader__`）注册一个 `conversation.view` slot 条目：id `pstack`、order 20、locale `pstack`、label `pstack`，组件拿到会话标准 props（`sessionId`/`useProjection`/`useSession`/`t`）。
- 只读数据源：`todos`、`subagentCatalog`、`sessionStats`、`tokenUsage`、`contextPressure`、`contextBreakdown` + `ctx.sessions.list`（子代理状态/子代理 token）。
- 布局：阶段轨 → 紧凑指标条 → Playbook 步骤 / Agent 编队 + 验证门禁；空状态提示 `/poteto-mode`。
- 条件可见（v0.3）：Host 半边注册 `pstackActivity` projection（折叠 `user/message`、`skill` 工具调用、`pstack_agent` 调用，只认直接人类输入，stateVersion=2）；浏览器半边订阅当前主会话的该 projection，只有 active 时才注册 `conversation.view` 条目，切换会话时相应增删。没用过 pstack 的会话看不到 tab。
- 验证：临时 `$DSH_HOME` web profile + agent-browser；实测"普通会话无 tab → /poteto-mode 后出现 → 切回普通会话消失 → 切回 pstack 会话恢复"，截图见 `docs/screenshots/`。不碰用户 profile。见 `docs/ui-tab.md`。

## 6. 改写契约

完整版写进 `docs/harness/dsh.md`（批次 3），这里是所有 worker 必须遵守的摘要：

| 上游（Cursor） | DSH |
|---|---|
| `Read` / "read the file" | `read` 工具 |
| `Grep` / `Glob` | `grep` / `glob` |
| `Shell` / bash | `bash` |
| `Write` / `Edit` | `write` / `edit` |
| `TodoWrite` / todolist | `todo_write`（整表替换，无 id） |
| `Task` / `subagent_type` | `pstack_agent`（默认 poteto-agent preset；审查传 `agent_preset: "pstack-comment-sicko"`） |
| `run_in_background: true` | 删除（`pstack_agent` 默认后台，完成通知自动到达） |
| `environment: "cloud"` / `readonly` | 删除；需要隔离就在 prompt 里让父代理 `git worktree add`；只读靠 prompt 声明 |
| `AskQuestion` | `ask_user_question` |
| WebSearch / WebFetch | `web_fetch`（有 `web_search` 时可用） |
| 模型 slug（`claude-opus-5-5-xhigh-fast` 等） | 角色名 + `~/.agents/pstack-models.md`；调用时传 `provider`/`model`/`reasoning_effort`，缺省 inherit-parent |
| `~/.cursor/rules/pstack-models.mdc`、`~/.claude/rules/...` | `~/.agents/pstack-models.md` |
| Cursor transcripts（`~/.cursor/projects/<slug>/agent-transcripts/`） | `$DSH_HOME/sessions/<workspace-slug>/<session-id>/session.v4.jsonl.zstd`，用 `zstd -dc` 读；只读当前 workspace |
| `/loop` | `schedule_create`（会话级循环提醒）或 `goal` 轮次 |
| Cursor Automations / routines / update_state | `schedule_create` / webhook 插件；否则 `Skipped in DSH: <step>. <reason>.` |
| Bugbot | `gh pr view --comments` / `gh api` 读 PR 评论线程 |
| Cursor cloud agents | 本地 `git worktree`；不声称云端 |
| custom mode 常驻（option+enter） | 无对应：每条任务手动 `/poteto-mode`，或写进项目 `AGENTS.md`；`Skipped in DSH` |
| `control-ui` / `control-cli` / `deslop` / `create-skill`（cursor-team-kit / Cursor 内置） | 用可用自动化替代：Playwright/CDP、tmux/PTY、自审 diff、agentskills.io 规范；`cursor-team-kit` 不提供 |
| `~/.cursor/plugins`、`.cursor-plugin/` | 本 bundle 的 `skills/` 目录（技能 base dir 的上一级） |

改写规则：
1. 只改调用层与 harness 事实，**不改** pstack 的策略、质量标准、写作风格、playbook 步骤逻辑。
2. 正文保持英文；新增的 DSH 专有说明也用英文。
3. 不出现 `Cursor`、`~/.cursor`、`~/.claude`、`subagent_type`、`claude-*`、`gemini-*`、`Bugbot`、`/loop`、`control-ui`、`deslop` 等 token（lint 白名单除外）。
4. 无法映射的步骤：一行 `Skipped in DSH: <step>. <reason>.`，然后继续，不停止、不追问。
5. frontmatter 只保留 DSH 认识的键（name/description/whenToUse/disable-model-invocation/user-invocable）；删除 `icon`/`color`/`paths`/`mode`/`reminder`。
6. 相对引用保持相对 SKILL.md 的写法；不写绝对路径。
7. 技能间引用：热路径用 `skill` 工具、其余用 read 读 `../<name>/SKILL.md`，依赖 DSH 提供的 "Base directory for this skill"。
8. 工具名写成反引号代码（`` `read` ``），动作描述保持自然语言。

## 7. 内容清单与取舍

| 内容 | 数量 | 处理 |
|---|---|---|
| `skills/*/SKILL.md` | 60 | 全量 DSH 化；19 个热路径改 invocation |
| `skills/poteto-mode/playbooks/*.md` | 22 | 全量 DSH 化 |
| `skills/poteto-mode/worker.md` | 1 | DSH 化（子代理首行读取的文件） |
| `principle-*` | 24 | 全量 DSH 化，保持仅用户触发 |
| `skills/*/references/*` | 10 个目录 | 全量 DSH 化（含 bugbot-triage → PR 评论流程） |
| `show-me-your-work/scripts/log.sh` | 1 | 保留（bash 通用） |
| `poteto-mode/scripts/watch-pr/` | 16 | 保留；`bootstrap.ts` 的 bun 依赖改为 node（`node --experimental-strip-types` 或 `npx tsx`），`package.json` 脚本同步 |
| `poteto-mode/scripts/worktree-audit.sh` | 1 | 保留；transcript 扫描路径改 DSH |
| `statechart/scripts/` | ~496 文件 / 4.5MB | 排除 `test/`（4.1MB fixtures），保留工具链（~400KB） |
| `docs/guide/*.md` | 11 | 全量 DSH 化 |
| `automations/benny` | 24 | 排除（Cursor Automations 运行时） |
| `mirror-assets`、`docs/guide/images`、`assets`、`.cursor-plugin`、`SYNC-LOG.md` | — | 排除（二进制/镜像元数据） |
| `agents/poteto-agent.md`、`agents/comment-sicko.md` | 2 | 导入并 DSH 化，作为两个 preset 的 persona 来源 |
| `docs/harness/claude-code.md`、`docs/harness/antigravity.md`、`docs/harness/hermes.md` | 3 | **排除**：其他 harness 适配文档，由 `docs/harness/dsh.md` 取代（port-map 记录删除） |
| `MIRROR.md` | 1 | 内容并入 `NOTICE` 的来源段 |
| `SYNC-LOG.md` | 1 | 排除（镜像同步日志） |

## 8. Commit 批次（12 批，全部直接 push `main`）

| # | commit | 内容 | 验收 |
|---|---|---|---|
| 1 | `chore: scaffold @minus77/pstack-dsh bundle` | package.json、cordis.patch.yml、lib/index.js、LICENSE 双版权、NOTICE、.gitignore、README 占位、docs/design.md、docs/superpowers/plans/*、`scripts/verify-skills.mjs`、`scripts/lint-no-cursor-terms.mjs`、`port/lint-allowlist.json` | `node --check lib/index.js`；`verify --expect 0`；lint 基线通过；YAML 结构校验；**临时 `$DSH_HOME` 冒烟**（见 §11 回退） |
| 2 | `vendor: import pstack bbbb41f (v0.15.51)` | 上游 60 技能 + playbooks + references + scripts + docs/guide + agents 原样导入；`upstream.json`（baseCommit=`bbbb41f4b3545c444bbe0ffb6d67b2129af06c76`）；`port/port-map.md` 初稿 | 164 个 `.md` / 7624 行与上游一致（排除 docs/harness 两篇与 SYNC-LOG） |
| 3 | `docs: add DSH harness adaptation contract` | `docs/harness/dsh.md`（第 6 节完整版） | 无 lint 违规（该文件本身） |
| 4 | `refactor(skills): DSH-adapt entry mode and playbooks` | poteto-mode SKILL.md + worker.md + 22 playbooks + bugbot-triage 参考 | 该目录 lint 0；playbook 步骤逐条映射检查 |
| 5 | `refactor(skills): DSH-adapt the 24 principles` | principle-* | 该目录 lint 0 |
| 6 | `refactor(skills): DSH-adapt investigation and writing skills` | how/why/teach/recall/ketchup*/in-your-own-words/sharpen/reframe/bro/poteto-help/automate-me/reflect/unslop/technical-writing/no-prose | 该目录 lint 0 |
| 7 | `refactor(skills): DSH-adapt engineering and verification skills` | architect/blast-radius/tdd/correct/benchmark-checklist/typescript-best-practices/create+maintain verification/statechart/show-me-your-work | 该目录 lint 0 |
| 8 | `refactor(skills): DSH-adapt delegation and meta skills` | arena/swarm/interrogate/figure-it-out/make-bot-ui/setup-pstack（技能正文） | 该目录 lint 0 |
| 9 | `feat: DSH model settings and setup-pstack` | setup-pstack DSH 版 + `docs/harness/models-template.md` + 技能内模型引用改角色名 | verify + 人工核对默认值 |
| 10 | `docs: adapt the guide to DSH` | docs/guide 11 篇 | 该目录 lint 0 |
| 11 | `feat(scripts): upstream report and DSH compat check` | `scripts/upstream-report.mjs`、`scripts/check-dsh-compat.mjs`、upstream.json 定稿、port-map 定稿、allowlist 清空 | `npm run check` 全绿 |
| 12 | `docs: bilingual README, NOTICE, CHANGELOG; v0.1.0` | README.md/README_en.md、NOTICE、CHANGELOG、tag `v0.1.0` | 安装说明 dry-run；lint allowlist 为空 |

## 9. 团队执行（Agent Teams）

- 共享任务板：每个 commit 批次一个 task，附写范围（write scope）与验收；批次 3 是批次 4–8 的依赖，批次 9–12 依赖前面的技能改写。
- 6 个 worker 并行：W1 核心+playbooks、W2 principles、W3 理解+写作、W4 工程+验证、W5 委派+元技能、W6 guide；lead 写 scaffold/contract/scripts/README 并**统一 commit + push**。
- worker 禁止执行 git 写操作；只写自己被分配的目录；完成后自检 lint/verify 并回报。
- 批次 1 完成后、批次 4 开始前，必须完成**临时 `$DSH_HOME` 冒烟**（不碰用户 profile）：启动一次性 DSH、安装本地 bundle、确认两个 preset 与 `pstack_agent` 可见。冒烟失败则触发 §11 回退方案，不得先改写 4.5k 行正文。
- 每批 commit 前由 lead 跑门禁 + 一次 diff 审查（可派 reviewer subagent）；最终一次整分支 review。
- 进度用 `docs/design.md` + git log 追踪；subagent 的写范围互不重叠，避免冲突。

## 10. 验收

- **每批**：`scripts/lint-no-cursor-terms.mjs`（对本批文件 + 全局 allowlist）、`scripts/verify-skills.mjs`（技能可解析、name 匹配、正文非空、相对链接存在）、Markdown 链接检查。
- **终验**：60/60 技能通过 verify；19+1 的 invocation 规则逐文件断言；provider 在进程内挂载成功并列出全部技能；`check-dsh-compat.mjs` 对照本机 DSH 0.2.2-rc.5 通过；lint 0 违规（allowlist 空，provenance 文档除外）；`git status` 干净；12 个 commit + tag 已推送。
- **端到端**：用户在 DSH 插件管理器安装本地目录 → 新会话出现 19 个技能 catalog 与 `pstack_agent` 工具 → 输入 `/poteto-mode` 能正常注入正文。这一步由用户确认，不包含在自动化验收里。

## 11. 风险与缓解

| 风险 | 缓解 |
|---|---|
| host 层工具/预设的真实可见性未在本机安装验证 | 用户安装后第一件事检查 `pstack_agent` 与两个 preset；若不可见，回退为"技能正文用 `subagent` + prompt 前缀"，其余不变 |
| 60 文件改写质量漂移 | 统一 contract + lint 门禁 + 每批 review + 抽查 10% 文件人工比对 |
| 与上游同步成本高 | upstream-report 输出逐文件变更；port-map 记录每个文件的改写点 |
| DSH 升级破坏兼容 | `engines.dsh` 限定 `<0.3.0`；compat 脚本一键复查 |
| 包名/安装路径混淆 | 包名 `@minus77/pstack-dsh`，README 只给本地目录与 GitHub tag 两种安装法 |
| 4.5MB statechart fixtures 拖大仓库 | 排除 `test/`，port-map 注明 |

## 12. Builder 已做的决定（可否决）

1. 包名 `@minus77/pstack-dsh`（0.3.2 起发布到 npm）。
2. v0.1 不做 GUI 设置页，模型配置走 `~/.agents/pstack-models.md`。
3. `statechart/scripts/test` fixtures 不随包发布。
4. `watch-pr` 脚本保留并要求 Node ≥ 22，不再要求 bun；`bootstrap.ts` 改 node。
5. commit message 用英文 Conventional Commits；README 中文为主 + `README_en.md`，技术文档英文。
6. 版本 `0.1.0`，tag `v0.1.0`。
7. 12 个 commit，逐批 push `main`（如你要 PR 流程请现在说）。
8. 上游基线：`backnotprop/pstack` 分支 `main` @ `bbbb41f4b3545c444bbe0ffb6d67b2129af06c76`（2026-12-06，v0.15.51），只导入该快照，不做逐日跟随。
9. `agents/*.md` 导入并 DSH 化，作为 preset persona 来源；`docs/harness/{claude-code,antigravity}.md` 不导入（由 dsh.md 取代）。
10. `setup-pstack` 采用"最小替换"而非重写；单 provider 时 cross-judge 跳过并显式标注，不用同模型伪造跨厂商裁决。
11. 批次 1 后用临时 `$DSH_HOME` 做一次真实安装冒烟，验证 host 层工具与 preset 可见性；不碰用户 profile。

## 13. Builder check 结论

独立 builder 复核后提出的 6 个问题，已全部收敛：

| # | 问题 | 处置 |
|---|---|---|
| 1 | 上游快照到底是哪个 repo/branch/commit | 已固定：`backnotprop/pstack` main @ `bbbb41f`；验收数字改为"164 个 `.md` / 7624 行（排除两份其他 harness 文档与 SYNC-LOG）" |
| 2 | host 层可见性能否在改写前验证 | 批次 1 后加临时 `$DSH_HOME` 冒烟门禁；失败即回退，不先改 4.5k 行 |
| 3 | 单 provider 时跨厂商角色怎么降级 | 已写死规则：同模型 fan-out 允许、cross-judge 跳过并标注、不伪造跨厂商结论 |
| 4 | setup-pstack 重写还是最小替换 | 最小替换：保留上游迁移/校验逻辑，只换检测与词汇 |
| 5 | `agents/*.md` 与 `docs/harness/*` 的取舍 | agents 导入作 persona 来源；其他 harness 文档不导入；lint 允许 provenance 文档 |
| 6 | 直接 push main 还是 PR 流程 | 默认直接 push（用户已要求分批 commit）；如需 PR 由用户明确 |

## 14. v0.4.0 后的现状（2026-12-23）

前面 1 至 13 节是 2026-12-07 的首次设计记录。2026-12-23 的 0.4.0 改动如下，本文中与这些事实冲突的旧表述以本节为准：

- **多版本 DSH**：`engines.dsh` 改为 `^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4`，实测 `0.2.2-rc.5`、`0.2.3-alpha.4`、`0.3.0-rc.4`、`0.3.0-rc.5`。兼容门禁改用真正的 `semver`，同时按 npm 默认规则与 DSH 的 `includePrerelease: true` 规则判断，并检查客户端会话契约与 host/preset 配置；CI 逐版本运行。
- **执行视图**：`pstackActivity` 升至 `stateVersion: 3`，在 `active` 与 `reason` 之外记录最多 40 条 `trace`（触发、技能加载、`pstack_agent` 委派，含 preset、任务标签与时间）。`/how` 等单独技能调用显示“单独技能调用”横幅、轨迹与编队，不显示 playbook 阶段；`/poteto-mode` 触发后显示阶段轨、步骤与验证门禁。
- **客户端会话读取**：改用标准 `useSessions`、顶层 `refresh`、`SessionListState.byId` 与 `id`，并使用 `displayTitle || title`；子代理在首次出现和结束时刷新投影，修正标题、运行状态、角色与 token 显示。
- **上游同步**：基线更新为 `8dc8b6a4d148e04599f0f09ea5043e7a8f87a343`（v0.15.51，2026-12-21），移植 harness 无关的模型处理、同族旧 slug 迁移、真实路由传参注释与 DSH Subagent 授权说明；Hermes 适配文档不移植。
- **验证**：新增 42 项契约测试、Node 22/24 CI 与 4 个 DSH 版本的兼容矩阵；真实 Web 界面在 0.2.2-rc.5、0.3.0-rc.4、0.3.0-rc.5 上验证，包含会话切换无未捕获页面错误；`docs/ui-tab.md` 与两份 README 已按新行为重写，截图来自真实隔离实例。

## 15. v0.5.0 后的现状（2027-01-02）

v0.5.0 支持到 DSH `0.4.0-rc.2`。前面各节的旧版本表述保留为历史记录，与当前实现冲突处以此节为准：

- **DSH 0.4 兼容**：`engines.dsh` 扩为 `^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4 || ^0.4.0-rc.2`。DSH 0.4.0-alpha.2 移除了 `data-conversation-composer-overlay`，`client.js` 按 `window.__DSH_BOOT__.release.version` 分流：0.4+ 用 `flex: 1 1 0`、`min-height: 0`、`z-index: 1`、`margin-block: 1px calc(-1 * var(--dsh-composer-height, 152px))` 的 flex View；0.2.2–0.3.x 保留 `height: 100%` 与旧属性。
- **宿主与 preset**：`lib/index.js`、`lib/projection.js` 与 `cordis.patch.yml` 对 0.4.0-rc.2 无需改动；18 条 host/preset 行（含两条 `@deepseek-ai/dsh-agent-preset` 行，经默认导出的 `AgentPreset.Config` 校验）全部通过。
- **兼容门禁**：`scripts/check-dsh-compat.mjs` 增加 0.4 composer overlay 契约、客户端会话/slot/locale/模块加载器标记、宿主 projection/tool-subagent/spawn 契约；校验 `AgentPreset` 默认导出的 `Config` 与 `entryListProblem`；即使有问题也打印已通过项。CI 兼容矩阵扩为 5 个版本。
- **验证**：50 项契约测试；五个支持版本的兼容门禁全部通过（含 app.asar 0.4.0-rc.2）；真实 Web 界面在五个版本上跑通（0.4 新布局、旧版旧布局），页面错误为 0；原始记录与截图见 `docs/audit/evidence/dsh-040.md`。
