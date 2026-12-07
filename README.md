# pstack-dsh

poteto 的 [pstack](https://github.com/backnotprop/pstack) 的 DeepSeek Harness 移植。

pstack 是一套"反 slop"的工程纪律：60 个技能、22 个 playbook、24 条原则，全部以
Markdown 写成。本仓库把它们改成 DSH 原生的调用层：`pstack_agent` 子代理、
agent preset、`~/.agents/pstack-models.md` 模型配置，并用 lint / verify 门禁保证
不残留 Cursor 指令。

> 状态：v0.1.0 开发中。安装、使用与移植细节见后续章节（批次 12 完成时补全）。

## 来源与许可

技能内容来自 poteto（Lauren Tan）的 pstack，MIT；本移植 MIT。见 [NOTICE](./NOTICE)
与 [LICENSE](./LICENSE)。
