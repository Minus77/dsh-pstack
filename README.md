# pstack-dsh · DeepSeek Harness 版 pstack

[![release](https://img.shields.io/github/v/tag/Minus77/dsh-pstack?label=release&color=3a42d6)](https://github.com/Minus77/dsh-pstack/tags) [![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5%20to%200.4.0--rc.2-3a42d6)](https://github.com/deepseek-ai) [![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

**中文** · [English](./README_en.md)

poteto 的 [pstack](https://github.com/backnotprop/pstack)（60 个技能、22 个 playbook、24 条原则）的 DeepSeek Harness 移植。技能正文全部 DSH 化，子代理走 `pstack_agent` + agent preset，模型按角色配置，并带一个**用过 pstack 才出现**的执行视图 tab：它记录触发、技能加载和子代理委派，并按 DSH 版本分别校验兼容性。兼容门禁覆盖 DSH `0.2.2-rc.5`、`0.2.3-alpha.4`、`0.3.0-rc.4`、`0.3.0-rc.5`、`0.4.0-rc.2`；真实 Web 界面在五个版本上都跑通，会话切换无未捕获页面错误。

这套方法论来自土豆姐 [poteto](https://github.com/poteto)（Lauren Tan），React 核心团队成员。AI 很容易写出一大堆看起来对、其实不对的代码。她的做法正好相反：想快，先深入。写更少、更对的代码，先复现再修根因，改完用真实产物验证，确认可信之后再并行。pstack 是她把这套做法写成的成套技能与流程：60 个技能、22 个 playbook、24 条原则。本仓库是它的非官方 DeepSeek Harness 移植，只换调用层（工具名、子代理 preset、按角色的模型配置），方法论本身和 playbook 步骤不动。

玩法怎么用、每一步做什么：见 [使用指南](./docs/guide/README.md)。DSH 调用层怎么映射：见 [改写契约](./docs/harness/dsh.md)。

![pstack 执行视图](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/03-tab.png)

> 截图来自真实运行的 DSH 0.3.0-rc.4 隔离实例；条件显示的两种状态见下文。0.4.0-rc.2 的实机截图见 [兼容证据](./docs/audit/evidence/dsh-040.md)。

## 它解决什么问题

pstack 不是代码，是土豆姐把自己日常的工程纪律写成的一套"反 slop"流程：先把问题想清楚、写更少但更对的代码、用真实产物验证、再并行。它原本按 Cursor 的工具名、模型 slug、子代理类型写成，直接搬进 DSH 会让模型照抄 `~/.cursor/rules`、`subagent_type`、`claude-*` 这类无效指令。

这个移植只替换**调用层**，不动策略、质量标准和 playbook 步骤：

- **内容完整**：60 个技能、22 个 playbook、24 条原则、11 篇指南全部 DSH 化。
- **入口可靠**：`/poteto-mode` 正常触发；19 个热路径技能 + `/setup-pstack` 可被模型用 `skill` 工具加载，其余 40 个保持用户专用、不占常驻 token。
- **可执行**：`pstack_agent` 委派 + `pstack-poteto-agent` / `pstack-comment-sicko` 两个 agent preset；模型按角色读 `~/.agents/pstack-models.md`。
- **执行可见**：只读 tab 展示阶段轨、playbook 步骤、执行轨迹、Agent 编队、验证门禁与会话指标。直接用 `/how` 等技能时显示“单独技能调用”，不套用 playbook 阶段。
- **多版本可靠**：`engines.dsh` 实测覆盖 0.2.2-rc.5、0.2.3-alpha.4、0.3.0-rc.4、0.3.0-rc.5、0.4.0-rc.2；兼容门禁同时校验 npm 与 DSH 两套 semver 规则、provider、客户端会话与 composer overlay 契约、host/preset 配置（含 18 条行）。
- **可验证**：契约测试、Cursor 残留 lint、60 技能校验、DSH 兼容门禁、上游变更报告，以及 Node 22/24 与 5 个 DSH 版本的 CI。
- **可跟进**：上游基线锁定为 `backnotprop/pstack` @ `8dc8b6a`（v0.15.51，2026-12-21），已同步土豆姐“模型处理与 harness 无关”的最新调整；`upstream.json` + `port/port-map.md` 记录差异。

## 功能

| 能力 | 说明 |
| --- | --- |
| 完整技能库 | 60 个技能，覆盖调查、设计、编码、评审、验证、写作、并行 |
| 22 个 playbook | 由 `/poteto-mode` 按任务路由：bug fix、feature、refactor、perf、hillclimb、prototype、visual parity、babysit、shipping、autonomous run 等 |
| 24 条原则 | 懒化协议、删减优先、根因修复、证明有效、上下文窗口守卫、不阻塞人类…… |
| pstack Tab | 会话标签栏里的只读执行视图：阶段轨、playbook 步骤、执行轨迹、Agent 编队、验证门禁、会话数据 |
| 执行轨迹 | 记录触发、`skill` 加载、`pstack_agent` 委派（角色与任务标签，不存 prompt），每会话最多 40 条 |
| 单独技能调用 | `/how` 等非 playbook 调用展示自己的触发与轨迹，不再声称在等待 `/poteto-mode` 写步骤 |
| 条件显示 | 只有用过 pstack 的会话才出现该 tab；普通会话标签栏保持原样 |
| 委派子代理 | `pstack_agent` 默认 `pstack-poteto-agent`，`/no-comments` 传 `pstack-comment-sicko`（工具级只读） |
| 行级模型配置 | `~/.agents/pstack-models.md` 按角色写 `provider/model` + `reasoning_effort`，缺省 `inherit-parent` |
| 19 + 1 目录策略 | 热路径技能进 DSH catalog；其余用户 `/name` 触发 |
| 多版本 DSH | 兼容 0.2.2-rc.5、0.2.3-alpha.4、0.3.0-rc.4/rc.5 与 0.4.0-rc.2；0.4 用新 flex 布局，旧版保留 composer overlay 兼容路径；CI 逐版本运行兼容门禁 |
| 移植门禁 | `test` / `verify` / `lint` / `compat` / `upstream-report`，外加 Node 22/24 与 5 个 DSH 版本的 CI |
| 双语界面 | tab 文案跟随 DSH 界面语言（中文 / English），无需单独设置 |
| 只读可视化 | tab 只读 session projection，不写回状态、不发额外模型请求 |

## pstack Tab

tab 平时不存在。第一次真正用上 pstack 之后，当前会话才出现这个页；切到没用过 pstack 的会话，它又会消失。

**普通会话：没有 pstack 页**

![普通会话没有 pstack 标签](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/01-hidden.png)

**输入 `/how` 之后：pstack 页出现，显示单独技能调用**

![用过 pstack 后出现标签](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/02-appears.png)

触发条件（任一命中即可，之后该会话一直保留）：

- 用户直接输入以 pstack 斜杠命令开头的消息（`/poteto-mode`、`/how`、`/why` ……）；
- 模型用 `skill` 工具加载本包的技能；
- 调用 `pstack_agent`。

技能目录（catalog）这类合成上下文里即使出现 `"/how"` 字样也不算，避免普通会话被误判。

**运行中的执行视图**

![执行视图](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/03-tab.png)

| 区域 | 数据来源 | 作用 |
| --- | --- | --- |
| 阶段轨 | `todos` + 触发记录 | 触发 → 选 Playbook → 执行 → 验证 → 交付，高亮当前阶段；只有 `/poteto-mode` 或后续触发过它时才显示 |
| Playbook 步骤 | `todos` | `/poteto-mode` 写进 todo 的步骤、进度条与当前步骤；DSH 在下一轮 `turn/start` 清空 todo，所以这里反映当前这一轮的清单 |
| 执行轨迹 | `pstackActivity.trace` | 触发、加载的技能、`pstack_agent` 委派（preset + 任务标签）；只保留最近 40 条，不保存 prompt 字段 |
| Agent 编队 | `subagentCatalog` + session list | 本会话与 `pstack_agent` 子代理：真实会话标题、运行状态、角色和 token；子代理首次出现与结束时刷新投影 |
| 验证门禁 | `todos` | 文本含验证、测试、评审、基准等完整词的步骤及其状态；`Checkout` 这类词不会误判 |
| 指标条 | `sessionStats` / `tokenUsage` / `contextPressure` / `contextBreakdown` | 上下文占用、输入/输出 token、轮次/步骤、模型与工具耗时 |

直接输入 `/how`、`/why` 等技能时，视图显示“单独技能调用”横幅、执行轨迹和 Agent 编队，不显示 playbook 阶段、步骤或验证门禁。之后在同一会话里用 `/poteto-mode` 启动 playbook，阶段轨与步骤才会出现。

**英文界面**（跟随 DSH 语言，不用单独配置）

![英文界面](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/04-english.png)

![英文界面下的普通会话](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/05-english-hidden.png)

详细说明（判定逻辑、空状态、限制）见 [docs/ui-tab.md](./docs/ui-tab.md)。

## 安装

要求：DeepSeek Harness `0.2.2-rc.5`、`0.2.3-alpha.4`、`0.3.0-rc.4`、`0.3.0-rc.5` 或 `0.4.0-rc.2`（`engines.dsh: ^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4 || ^0.4.0-rc.2`），Node.js `>= 22`，Web 或 Desktop profile。兼容门禁在五个版本上运行；真实 Web 界面在五个版本上都验证过（0.4.0-rc.2 走新的 flex 布局，0.2.2-rc.5 至 0.3.0-rc.5 走旧的 overlay 属性）。更早的 0.2.x、0.3.0 预发布版与 0.4.0-rc.2 之前的 0.4 预发布版未验证，不在支持范围内。

### 1. 插件管理器安装（推荐）

DSH → 设置 → 插件 → 添加插件，输入包名：

```text
@minus77/pstack-dsh
```

装完重启或按提示刷新页面。npm 最新发布版是 `0.3.4`；本文的 0.5.0 改动在 `main` 与 `v0.5.0` tag，未发布到 npm 前可从 GitHub tag 直装：

```text
github:Minus77/dsh-pstack#v0.5.0
```

<details>
<summary>本地目录安装（开发 / 离线）</summary>

```bash
git clone https://github.com/Minus77/dsh-pstack.git
```

然后在插件管理器里选择这个目录即可；`plugin_manager` 的 `install_bundle` 接受本地绝对路径。

</details>

<details>
<summary>手动加入 profile bundles（不用插件管理器时）</summary>

编辑 `~/.dsh/profiles/<profile>/package.json`，把包名追加到 `dsh.profile.bundles`：

```json
{
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app",
        "@minus77/pstack-dsh"
      ]
    }
  }
}
```

重启该 profile 的 Harness。

</details>

> npm 包名是带 scope 的 `@minus77/pstack-dsh`。无 scope 的 `pstack-dsh` 属于另一个社区移植，两者不是同一个包，不要混装。

### 2. 验证安装

新开会话，输入 `/poteto-mode 用一句话说明你的任务`；一个回合后标签栏应出现 **pstack**。打开标签，`执行轨迹` 应记录 `/poteto-mode` 触发，`Agent 编队` 应显示本会话的真实标题。用 `/how 用一句话说明这个仓库` 这类直接技能调用时，应看到“单独技能调用”而不是 playbook 阶段。

## 使用

### 启动一次 pstack 流程

```text
/setup-pstack
/poteto-mode 修复这个 PR 里滚动每 750ms 漂移一点的问题，先复现再修
```

`/poteto-mode` 会把任务匹配到 playbook，把步骤抄进 todo 列表，并按需要委派 `pstack_agent`。tab 里的阶段轨和步骤列表会跟着走。

模型没有写 todo 时，阶段轨仍会显示当前阶段，`Playbook 步骤` 会提示等待步骤；`执行轨迹` 仍会记录触发和已发生的委派。下一次 `turn/start`（包括子代理完成后的自动回合）会按 DSH 的 todo 语义清空上一轮清单。

### 直接调用技能

不经过 mode 也可以单独用：

| 场景 | 技能 |
| --- | --- |
| 看懂一个子系统 | `/how`、`/why`、`/teach` |
| 写代码前定形状 | `/architect`、`/blast-radius` |
| 先失败测试再修 | `/tdd` |
| 评审 | `/interrogate`、`/no-comments` |
| 并行尝试 / 扇出 | `/arena`、`/swarm` |
| 删注释、去 AI 味 | `/no-comments`、`/unslop`、`/no-prose` |
| 验证与交付 | `/create-verification-skill`、`/show-me-your-work`、`/benchmark-checklist` |

完整清单见 [技能目录](./docs/guide/README.md)。

### 模型配置

```text
~/.agents/pstack-models.md
```

```text
# defaults: 3
# budget: large
feature, refactoring: inherit-parent
bug-fix: inherit-parent
arena runners: inherit-parent, inherit-parent, inherit-parent
swarm workers: inherit-parent
```

`/setup-pstack` 会自动检测可用路由并写入。只有一个授权路由时，`arena cross-judge` 会显式跳过并标注，不会伪造跨厂商结论。完整模板见 [docs/harness/models-template.md](./docs/harness/models-template.md)。

`list_subagent_models` 只返回 DSH 当前授权给这个会话的路由。DSH 的 Subagent 模型选择开关默认关闭，关闭时只返回父会话当前路由；要使用其他路由，在 **Plugins → Subagent** 页打开允许子代理选择模型的开关并选中路由（0.2.2-rc.5 为 **Settings → Plugins → Subagent**）。0.2.2-rc.5 在会话创建时记录授权，需要新建会话后重跑 `/setup-pstack`；0.2.3-alpha.4 与 0.3.x/0.4.x 在下一次调用生效，当前会话重跑即可。0.2.3-alpha.4 与 0.3.x/0.4.x 的同一页还有 **Default Subagent model**：设成其他路由后，省略路由字段的 `pstack_agent` 调用会走这个默认路由，不再继承父会话。

`inherit-parent` 表示省略 `provider`、`model` 与 `reasoning_effort` 三个字段，默认继承父会话路由；如果 0.2.3-alpha.4 或 0.3.x/0.4.x 通过 **Default Subagent model** 指定了别的路由，省略字段时走该默认路由。只有一个授权路由时，各角色保持 `inherit-parent`，面板跳过跨厂商评委；同模型 fan-out 仍有独立上下文价值，但不会带来跨厂商的盲区互补。

### 更新与卸载

- 更新：插件管理器里重新添加 `@minus77/pstack-dsh` 拉取最新版；从 tag 装的则换成新 tag 地址（例如 `#v0.5.0`）。
- 卸载：插件管理器移除 `@minus77/pstack-dsh`；技能与 tab 一并消失，已产生的会话日志不受影响。

## 技能组成

| 分组 | 数量 | 代表 |
| --- | --- | --- |
| 入口与 playbook | 1 + 22 | `/poteto-mode`、bug-fix、feature、shipping、autonomous-run |
| 原则 | 24 | 懒化协议、删减优先、证明有效、不阻塞人类 |
| 理解与写作 | 16 | `/how`、`/why`、`/teach`、`/recall`、`/unslop`、`/technical-writing` |
| 工程与验证 | 12 | `/architect`、`/tdd`、`/blast-radius`、`/statechart`、验证技能生成器 |
| 并行与对抗 | 4 | `/arena`、`/swarm`、`/interrogate`、`/figure-it-out` |
| 配置与元技能 | 3 | `/setup-pstack`、`/poteto-help`、`/make-bot-ui` |

上游 11 篇指南已翻成 DSH 版：[docs/guide](./docs/guide/README.md)。技能正文的改写规则集中在 [docs/harness/dsh.md](./docs/harness/dsh.md)。

## 开发与验证

```bash
npm install
npm test           # 契约测试：provider / projection / client 渲染 / 版本范围
npm run smoke:pack # 打包 tarball，在干净目录安装并加载真实入口
npm run check      # verify（60 技能 + invocation 策略）+ lint（Cursor 残留）
npm run compat     # 对照本机 DSH 校验引擎范围、provider、客户端会话与 composer overlay 契约、host/preset 配置（18 条行）
npm run upstream   # 上游变更报告（需要 .upstream/pstack checkout）
```

`npm run compat` 默认读取 `DSH_INSTALL_DIR`（Desktop 会自动使用当前安装版本）。验证其他版本时传入 `--dsh-dir`：

```bash
node scripts/check-dsh-compat.mjs --dsh-dir /path/to/dsh/node_modules/@deepseek-ai/dsh
```

CI 在 Node 22/24 上运行测试与静态门禁，并分别安装 `0.2.2-rc.5`、`0.2.3-alpha.4`、`0.3.0-rc.4`、`0.3.0-rc.5`、`0.4.0-rc.2` 运行兼容门禁。

```
lib/index.js         host 技能 provider
lib/projection.js    pstackActivity projection（决定 tab 是否出现，并记录执行轨迹）
client.js            浏览器半边：pstack 执行视图 tab
skills/              60 个技能（含 playbook / references / scripts）
agents/              两个子代理 persona
cordis.patch.yml     bundle 补丁：provider + pstack_agent + 两个 preset
scripts/             run-tests / verify / lint / compat / upstream-report
port/                port-map、上游基线、例外清单
docs/                设计、改写契约、指南、tab 说明
test/                契约测试：provider、projection、client 渲染、版本范围
```

提交规范：英文 Conventional Commits；每批改动直接推 `main`，发布打 tag。上游同步是"报告 + 人工重写"，不做自动 merge，见 `port/port-map.md`。

## 已知边界

- **只支持 Web / Desktop profile**：headless/ACP profile 没有 agent preset 服务，`pstack_agent` 不可用。
- **单授权路由时面板退化**：DSH 的 Subagent 模型选择关闭，或只授权一条路由时，同模型 fan-out 仍可用，但跨厂商评委席位会跳过并显式标注。
- **Cursor 专属能力无 1:1 对应**：Automations、Bugbot、cloud agents、`/loop`、`cursor-team-kit` 工具按改写契约降级或标注 `Skipped in DSH`。
- **Playbook 步骤跟着 DSH 的 todo 生命周期**：DSH 的 `todos` 在下一轮 `turn/start` 清空；子代理完成通知会启动新回合，所以子代理跑完后上一轮清单可能已经清空，执行轨迹和 Agent 编队仍保留。
- **执行轨迹只记录 pstack 信号**：触发命令名、本包技能名、`pstack_agent` 的 preset 与模型填写的任务标签、时间戳；不保存 prompt 字段、子代理原始名称、工具正文或推理。任务标签是模型填写的 `description`，压成一行并截到 120 字符，应视为会话可见信息。最多保留最近 40 条，更早的会丢弃；卡片只显示当前条数，不单独显示丢弃数量。
- **兼容范围有边界**：只验证了 0.2.2-rc.5、0.2.3-alpha.4、0.3.0-rc.4、0.3.0-rc.5、0.4.0-rc.2。真实 Web 界面在五个版本上都跑通：空白会话隐藏 tab，playbook 与 `/how` 会话出现 tab 并渲染，切到新会话后 tab 移除，页面错误数为 0；布局在 0.4.0-rc.2 走新的 flex 布局，在 0.2.2-rc.5 至 0.3.0-rc.5 走旧的 composer overlay 属性。五个版本都用 0.3.0-rc.4 写出的持久 v4 日志回放，没有在这些运行时上跑新的模型回合或真实 `pstack_agent` 派发。0.3.0-rc.1 至 rc.3、0.4.0-rc.2 之前的 0.4 预发布版与 0.2.3 更早的 alpha 未纳入。
- **不做货币成本**：DSH 客户端没有价格表，tab 只报 token 与耗时。
- **上游同步为手动**：技能正文全量改写，无法自动合并上游 diff。

## 隐私

- tab 只读：只读本会话的 session projection，不写回、不发额外模型请求、不经过网络。
- 执行轨迹只保存触发命令、技能名、preset、任务标签与时间戳；不保存 prompt 字段或技能正文。任务标签来自模型填写的 `description`，最多 120 字符，请勿在其中放入密钥或不愿被看到的内容。
- 插件不收集遥测；`/setup-pstack` 只写 `~/.agents/pstack-models.md`。
- 会话数据仍在 DSH 自己的存储里，卸载插件不会删除历史。

## 许可与致谢

- 技能、playbook、原则与 persona 来自土豆姐 poteto（Lauren Tan），MIT，出处
  [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack)，镜像 [backnotprop/pstack](https://github.com/backnotprop/pstack) @ `8dc8b6a`（v0.15.51，2026-12-21）。
- 本移植（bundle、provider、presets、改写、tab、脚本）© Lewis Wu，MIT。完整来源链见 [NOTICE](./NOTICE)。
- 先前社区移植 [aa2246740/pstack-dsh](https://github.com/aa2246740/pstack-dsh) 仅作事实参考，未复制代码或文案。
- 界面截图来自隔离 `DSH_HOME` 中真实运行的实例；数据来自本机对 `dsh-pstack` 的实际只读调用。

[English](./README_en.md)
