---
schema: 1
type: paper
placeholder: true
date: 2026-12-31T11:15:00+08:00
title: 让模型边想边做，而不是闷头瞎想
summary: ReAct 让语言模型交替输出推理和行动，遇到不确定的事就去查，减少了幻觉，在交互任务上明显超过模仿学习和强化学习。
channel: agent
tags: [ReAct, 工具调用, 推理]
highlights:
  - 想一步，查一步，再想下一步
  - ALFWorld 成功率提高 34 个百分点
  - WebShop 成功率提高 10 个百分点
source:
  platform: arxiv
  id: "2210.03629"
  url: https://arxiv.org/abs/2210.03629
  title: "ReAct: Synergizing Reasoning and Acting in Language Models"
  authors: [Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan, Yuan Cao]
  published: 2022-10-06
paper:
  venue: ICLR 2023
  affiliations: [Princeton University, Google Research]
  pdf: https://arxiv.org/pdf/2210.03629
  project: https://react-lm.github.io
generator:
  name: 示例
  model: claude-opus-5-6
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

把“思考”和“动手”交替写进提示词，模型就能一边推理，一边查资料或操作环境。

## 为什么重要

只推理的模型看不到外部信息，容易编造；只行动的模型缺少规划，出错后不知道怎么调整。今天多数智能体框架的循环，都能看到 ReAct 的影子。

## 怎么做的

模型反复输出三种内容：

1. **Thought**：分析现状，决定下一步。
2. **Action**：调用工具，例如搜索维基百科。
3. **Observation**：把工具返回的结果放回上下文。

```text
Thought: 需要先确认这部电影的导演是谁。
Action: Search[电影名]
Observation: ……导演是 A……
Thought: 接下来查 A 的出生年份。
```

它不需要训练，只要在提示词里放一两个例子。

## 结果

| 任务 | 相对模仿学习和强化学习的提升 |
| --- | --- |
| ALFWorld | 成功率 +34 个百分点 |
| WebShop | 成功率 +10 个百分点 |

在 HotpotQA 和 Fever 上，它通过维基百科 API 减少了思维链常见的幻觉和错误传播。

## 局限

- 每一步都要调用模型，速度慢、成本高。
- 工具返回的内容没有用时，模型可能重复相同的步骤。
