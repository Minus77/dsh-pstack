# pstack-dsh · DeepSeek Harness 版 pstack

[![release](https://img.shields.io/github/v/tag/Minus77/dsh-pstack?label=release&color=3a42d6)](https://github.com/Minus77/dsh-pstack/tags) [![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-3a42d6)](https://github.com/deepseek-ai) [![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

**中文** · [English](./README_en.md)

poteto 的 [pstack](https://github.com/backnotprop/pstack)（60 个技能、22 个 playbook、24 条原则）的 DeepSeek Harness 移植。技能正文全部 DSH 化，子代理走 `pstack_agent` + agent preset，模型按角色配置，并带一个**用过 pstack 才出现**的执行视图 tab，以及四道可验证的移植门禁。

这套方法论来自土豆姐 [poteto](https://github.com/poteto)（Lauren Tan），React 核心团队成员。AI 很容易写出一大堆看起来对、其实不对的代码。她的做法正好相反：想快，先深入。写更少、更对的代码，先复现再修根因，改完用真实产物验证，确认可信之后再并行。pstack 是她把这套做法写成的成套技能与流程：60 个技能、22 个 playbook、24 条原则。本仓库是它的非官方 DeepSeek Harness 移植，只换调用层（工具名、子代理 preset、按角色的模型配置），方法论本身和 playbook 步骤不动。

玩法怎么用、每一步做什么：见 [使用指南](./docs/guide/README.md)。DSH 调用层怎么映射：见 [改写契约](./docs/harness/dsh.md)。

![pstack 执行视图](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/03-tab.png)

> 截图中的流程数据为演示数据；条件显示的两种真实状态见下文。

## 它解决什么问题

pstack 不是代码，是土豆姐把自己日常的工程纪律写成的一套"反 slop"流程：先把问题想清楚、写更少但更对的代码、用真实产物验证、再并行。它原本按 Cursor 的工具名、模型 slug、子代理类型写成，直接搬进 DSH 会让模型照抄 `~/.cursor/rules`、`subagent_type`、`claude-*` 这类无效指令。

这个移植只替换**调用层**，不动策略、质量标准和 playbook 步骤：

- **内容完整**：60 个技能、22 个 playbook、24 条原则、11 篇指南全部 DSH 化。
- **入口可靠**：`/poteto-mode` 正常触发；19 个热路径技能 + `/setup-pstack` 可被模型用 `skill` 工具加载，其余 40 个保持用户专用、不占常驻 token。
- **可执行**：`pstack_agent` 委派 + `pstack-poteto-agent` / `pstack-comment-sicko` 两个 agent preset；模型按角色读 `~/.agents/pstack-models.md`。
- **可验证**：Cursor 残留 lint、60 技能校验、DSH 版本兼容检查、上游变更报告四道门禁。
- **可跟进**：上游基线锁定为 `backnotprop/pstack` @ `bbbb41f`（v0.15.51），`upstream.json` + `port/port-map.md` 记录差异。

## 功能

| 能力 | 说明 |
| --- | --- |
| 完整技能库 | 60 个技能，覆盖调查、设计、编码、评审、验证、写作、并行 |
| 22 个 playbook | 由 `/poteto-mode` 按任务路由：bug fix、feature、refactor、perf、hillclimb、prototype、visual parity、babysit、shipping、autonomous run 等 |
| 24 条原则 | 懒化协议、删减优先、根因修复、证明有效、上下文窗口守卫、不阻塞人类…… |
| pstack Tab | 会话标签栏里的执行视图：阶段轨、playbook 步骤、Agent 编队、验证门禁、会话数据 |
| 条件显示 | 只有用过 pstack 的会话才出现该 tab；普通会话标签栏保持原样 |
| 委派子代理 | `pstack_agent` 默认 `pstack-poteto-agent`，`/no-comments` 传 `pstack-comment-sicko`（工具级只读） |
| 行级模型配置 | `~/.agents/pstack-models.md` 按角色写 `provider/model` + `reasoning_effort`，缺省 `inherit-parent` |
| 19 + 1 目录策略 | 热路径技能进 DSH catalog；其余用户 `/name` 触发 |
| 移植门禁 | `verify` / `lint` / `compat` / `upstream-report` 四个脚本 |
| 双语界面 | tab 文案跟随 DSH 界面语言（中文 / English），无需单独设置 |
| 只读可视化 | tab 只读 session projection，不写回状态、不发额外模型请求 |

## pstack Tab

tab 平时不存在。第一次真正用上 pstack 之后，当前会话才出现这个页；切到没用过 pstack 的会话，它又会消失。

**普通会话：没有 pstack 页**

![普通会话没有 pstack 标签](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/01-hidden.png)

**输入 `/poteto-mode` 之后：pstack 页出现**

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
| 阶段轨 | `todos` 推导 | 触发 → 选 Playbook → 执行 → 验证 → 交付，高亮当前阶段 |
| Playbook 步骤 | `todos` | `/poteto-mode` 抄进 todo 的步骤、进度条、当前步骤 |
| Agent 编队 | `subagentCatalog` + session list | 本会话与 `pstack_agent` 子代理：角色、状态、token |
| 验证门禁 | `todos` | 带验证/评审/基准含义的步骤及其状态 |
| 指标条 | `sessionStats` / `tokenUsage` / `contextPressure` / `contextBreakdown` | 上下文占用、输入/输出 token、轮次/步骤、模型与工具耗时 |

**英文界面**（跟随 DSH 语言，不用单独配置）

![英文界面](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/04-english.png)

![英文界面下的普通会话](https://raw.githubusercontent.com/Minus77/dsh-pstack/main/docs/screenshots/05-english-hidden.png)

详细说明（判定逻辑、空状态、限制）见 [docs/ui-tab.md](./docs/ui-tab.md)。

## 安装

要求：DeepSeek Harness `0.2.2-rc.5`（`engines.dsh: >=0.2.2-rc.5 <0.3.0`），Node.js `>= 22`，Web 或 Desktop profile。

### 1. 插件管理器安装（推荐）

DSH → 设置 → 插件 → 添加插件，输入包名：

```text
@minus77/pstack-dsh
```

装完重启或按提示刷新页面。要从 GitHub tag 直装（不经 npm），输入 `github:Minus77/dsh-pstack#v0.3.3`。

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

新开会话，输入 `/poteto-mode 用一句话说明你的任务`；一个回合后标签栏应出现 **pstack**。再打开标签，`Agent 编队` 一栏应显示当前会话。

## 使用

### 启动一次 pstack 流程

```text
/setup-pstack
/poteto-mode 修复这个 PR 里滚动每 750ms 漂移一点的问题，先复现再修
```

`/poteto-mode` 会把任务匹配到 playbook，把步骤抄进 todo 列表，并按需要委派 `pstack_agent`。tab 里的阶段轨和步骤列表会跟着走。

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

`/setup-pstack` 会自动检测可用路由并写入。只有一个 provider 路由时，`arena cross-judge` 会显式跳过并标注，不会伪造跨厂商结论。完整模板见 [docs/harness/models-template.md](./docs/harness/models-template.md)。

### 更新与卸载

- 更新：插件管理器里重新添加 `@minus77/pstack-dsh` 拉取最新版；从 tag 装的则换成新 tag 地址（例如 `#v0.3.3`）。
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
npm run check      # verify（60 技能 + invocation 策略）+ lint（Cursor 残留）
npm run compat     # 对照本机 DSH 0.2.2-rc.5 校验 provider 契约
npm run upstream   # 上游变更报告（需要 .upstream/pstack checkout）
```

```
lib/index.js         host 技能 provider
lib/projection.js    pstackActivity projection（决定 tab 是否出现）
client.js            浏览器半边：pstack 执行视图 tab
skills/              60 个技能（含 playbook / references / scripts）
agents/              两个子代理 persona
cordis.patch.yml     bundle 补丁：provider + pstack_agent + 两个 preset
scripts/             verify / lint / compat / upstream-report
port/                port-map、上游基线、例外清单
docs/                设计、改写契约、指南、tab 说明
```

提交规范：英文 Conventional Commits；每批改动直接推 `main`，发布打 tag。上游同步是"报告 + 人工重写"，不做自动 merge，见 `port/port-map.md`。

## 已知边界

- **只支持 Web / Desktop profile**：headless/ACP profile 没有 agent preset 服务，`pstack_agent` 不可用。
- **单 provider 时面板退化**：同模型 fan-out 仍可用，但跨厂商评委席位会跳过并显式标注。
- **Cursor 专属能力无 1:1 对应**：Automations、Bugbot、cloud agents、`/loop`、`cursor-team-kit` 工具按改写契约降级或标注 `Skipped in DSH`。
- **tab 暂无"技能加载"维度**：DSH 没有 skill-load projection，下一步计划在 Host 侧补一个。
- **子代理 token 可能滞后**：新 spawn 的子代理需要一次 projection 刷新才显示 token。
- **不做货币成本**：DSH 客户端没有价格表，tab 只报 token 与耗时。
- **上游同步为手动**：技能正文全量改写，无法自动合并上游 diff。

## 隐私

- tab 只读：只读本会话的 session projection，不写回、不发额外模型请求、不经过网络。
- 插件不收集遥测；`/setup-pstack` 只写 `~/.agents/pstack-models.md`。
- 会话数据仍在 DSH 自己的存储里，卸载插件不会删除历史。

## 许可与致谢

- 技能、playbook、原则与 persona 来自土豆姐 poteto（Lauren Tan），MIT，出处
  [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack)，镜像 [backnotprop/pstack](https://github.com/backnotprop/pstack) @ `bbbb41f`（v0.15.51）。
- 本移植（bundle、provider、presets、改写、tab、脚本）© Lewis Wu，MIT。完整来源链见 [NOTICE](./NOTICE)。
- 先前社区移植 [aa2246740/pstack-dsh](https://github.com/aa2246740/pstack-dsh) 仅作事实参考，未复制代码或文案。
- 界面截图来自本机真实运行的实例；标注"演示数据"的一张使用构造数据展示运行中布局。

[English](./README_en.md)
