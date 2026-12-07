# pstack-dsh

poteto 的 [pstack](https://github.com/backnotprop/pstack) 的 **DeepSeek Harness** 移植。

pstack 是一套"反 slop"的工程纪律：60 个技能、22 个 playbook、24 条原则，全部用
Markdown 写成，没有运行时代码。它原本按 Cursor 的工具、模型和子代理写。本仓库把
调用层全部换成 DSH 原生机制，策略、质量标准与 playbook 步骤保持不变。

> 独立移植，不是官方项目。上游作者没有参与、也不背书。见 [NOTICE](./NOTICE)。

## 它给 DSH 带来什么

- **`/poteto-mode` 入口**：把任务匹配到 22 个 playbook 之一，再按步骤路由到具体技能。
- **60 个技能**：how/why/teach、architect/blast-radius/tdd、arena/swarm/interrogate、
  create-verification-skill（含 TLA+/Lean 形式化验证）、unslop/technical-writing 等。
- **19 个热路径技能进 catalog**：模型可以用 `skill` 工具加载；其余 40 个是用户专用，
  用 `/name` 触发，不占常驻 token。
- **两个命名子代理**：`pstack_agent` 默认跑 `pstack-poteto-agent`（写代码），
  `/no-comments` 传 `agent_preset: pstack-comment-sicko`（只读评论审查）。
- **per-role 模型配置**：写 `~/.agents/pstack-models.md`，DSH 词汇
  （`provider/model + reasoning_effort`），默认 `inherit-parent`。
- **可验证的移植**：`lint` 禁止 Cursor 残留，`verify` 校验 60 个技能，`compat`
  对照安装的 DSH 版本，`upstream-report` 报告上游变更。

## pstack Tab（执行视图）

只有当某个会话真正用上了 pstack 之后，它才会多一个 **pstack** 标签页（与「对话 / 轨迹 / 上下文 / 编队」并列）；没用过 pstack 的会话标签栏保持原样。触发方式包括输入 `/poteto-mode`（或任意 pstack 技能）、模型通过 `skill` 工具加载 pstack 技能、或调用 `pstack_agent`。第一次触发后标签立即出现，并在该会话内保持存在；切到没用过 pstack 的会话时标签会消失。

- **流程轨**：触发 → 选 playbook → 执行 → 验证 → 交付，高亮当前阶段。
- **Playbook 步骤**：从 `todos` projection 读取，显示进度条、当前步骤与完成状态。
- **Agent 编队**：本会话 + `pstack_agent` 子代理，运行状态与完成情况。
- **会话数据**：上下文占用、输入/输出 token、轮次/步骤、模型与工具耗时。

页面只读：数据全部来自 DSH 的 session projection（`todos`、`subagentCatalog`、`sessionStats`、`tokenUsage`、`contextPressure`、`contextBreakdown`），不写回任何状态。数据为空时会提示用 `/poteto-mode` 启动。

![pstack tab](docs/ui/pstack-tab.png)

对比：没用过 pstack 的会话（左）不显示标签；用过之后（右）出现 pstack 页。

![pstack tab hidden on a plain session](docs/ui/tab-hidden.png)
![pstack tab visible after /poteto-mode](docs/ui/tab-visible.png)

详细说明（数据来源、空状态、限制）见 [docs/ui-tab.md](docs/ui-tab.md)。

## 安装

要求：DeepSeek Harness `0.2.2-rc.5`（`engines.dsh: >=0.2.2-rc.5 <0.3.0`），
Web 或 Desktop profile（headless profile 没有 agent preset 服务，不适用）。

方式一，插件管理器安装本地目录：

```sh
git clone https://github.com/Minus77/dsh-pstack.git
# DSH → 设置 → 插件 → 添加插件 → 选择 pstack-dsh 目录
```

方式二，插件管理器输入 GitHub 地址（需要该 tag 存在）：

```text
github:Minus77/dsh-pstack#v0.1.0
```

不要发布到 npm：`pstack-dsh` 这个名字已被另一个社区移植占用，本包
`private: true`，只通过目录或 GitHub tag 安装。

## 开始用

1. 新会话里输入 `/setup-pstack`，选一个 budget。只有一个 provider 路由时所有角色
   写 `inherit-parent`，这是预期行为。
2. 输入 `/poteto-mode <你的任务>`。之后由 playbook 路由，需要委派时会用
   `pstack_agent`。

常用的直接入口：`/how`、`/why`、`/architect`、`/tdd`、`/unslop`、`/no-comments`、
`/blast-radius`、`/benchmark-checklist`、`/interrogate`、`/arena`、`/swarm`。

## 模型配置

文件：`~/.agents/pstack-models.md`（无 frontmatter，每个角色一行）：

```text
# defaults: 3
# budget: large
feature, refactoring: inherit-parent
arena runners: inherit-parent, inherit-parent, inherit-parent
arena cross-judge pool: inherit-parent
swarm workers: inherit-parent
```

`/setup-pstack` 负责检测、迁移和写入。只有一条 provider 路由时，跨厂商评委席位会
跳过并显式标注 `Skipped in DSH: cross-vendor judge (only one provider route).`，
不会伪装成独立评审。

## 仓库结构

```
skills/            60 个技能（含 poteto-mode 的 playbooks/references/scripts）
agents/            两个子代理的 persona 来源
lib/index.js       host 技能 provider（扫描 skills/，按 frontmatter 下发）
cordis.patch.yml   bundle 补丁：技能 provider + pstack_agent + 两个 agent preset
docs/harness/      改写契约（dsh.md）与模型模板
docs/guide/        上游 11 篇指南的 DSH 版
scripts/           verify / lint / compat / upstream-report
port/              port-map、lint allowlist、verify 例外
```

## 开发与验证

```sh
npm install
npm run check      # verify + lint
npm run compat     # 对照本机 DSH
npm run upstream   # 上游变更报告（需 .upstream/pstack checkout）
```

`docs/harness/dsh.md` 是改写契约；改任何技能正文前先读它。

## 已知限制

- 目标 profile 是 Web/Desktop（需要 agent preset 服务）；headless/ACP profile 会缺
  `pstack_agent`。
- 单 provider 时多厂商面板退化（同模型 fan-out 仍有独立上下文价值）。
- Cursor 专属能力没有 1:1 对应：Automations、Bugbot、cloud agents、`/loop`、
  cursor-team-kit 工具按 `docs/harness/dsh.md` 的规则降级或跳过。
- 上游同步是"报告 + 人工重写"，不是自动 merge（正文已全量改写）。

## 来源与许可

- 技能内容：poteto（Lauren Tan），MIT，来自
  [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack) 的镜像
  [backnotprop/pstack](https://github.com/backnotprop/pstack)。
- 本移植：Lewis Wu，MIT。完整来源链见 [NOTICE](./NOTICE)，许可证见 [LICENSE](./LICENSE)。
- 先前同类移植 [aa2246740/pstack-dsh](https://github.com/aa2246740/pstack-dsh) 仅作事实参考，
  未复制其代码或文案。
