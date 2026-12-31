---
schema: 1
type: paper
placeholder: true
date: 2026-12-24T10:00:00+08:00
title: 给几个解题步骤，模型就会推理了
summary: 在提示词里写出中间步骤，大模型的推理能力就会明显提升。540B 的模型只用 8 个例子，就刷新了 GSM8K 的最好成绩。
channel: llm
tags: [思维链, 提示工程, 推理]
highlights:
  - 不用训练，只要在例子里写出思考过程
  - 8 个例子刷新 GSM8K 最好成绩
  - 模型足够大时才明显有效
source:
  platform: arxiv
  id: "2201.11903"
  url: https://arxiv.org/abs/2201.11903
  title: Chain-of-Thought Prompting Elicits Reasoning in Large Language Models
  authors: [Jason Wei, Xuezhi Wang, Dale Schuurmans, Maarten Bosma, Brian Ichter, Fei Xia, Ed Chi, Quoc Le, Denny Zhou]
  published: 2022-01-28
paper:
  venue: NeurIPS 2022
  affiliations: [Google Research]
  pdf: https://arxiv.org/pdf/2201.11903
generator:
  name: 示例
  model: claude-opus-5-6
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

例子里不只写答案，还写出一步步的推导，模型回答新题时也会先推导再作答。

## 为什么重要

它说明大模型的一部分推理能力已经存在，只是需要合适的方式引出来。后来专门训练的推理模型，也延续了“先想再答”的思路。

## 怎么做的

普通示例：

```text
问：小明有 5 个球，又买了 2 罐，每罐 3 个，现在有几个？
答：11
```

思维链示例：

```text
问：小明有 5 个球，又买了 2 罐，每罐 3 个，现在有几个？
答：原来有 5 个。2 罐每罐 3 个，共 6 个。5 + 6 = 11。答案是 11。
```

## 结果

- 在三个大模型上，算术、常识和符号推理都有提升。
- 540B 参数的模型用 8 个思维链例子，在 GSM8K 上超过了微调过并带验证器的 GPT-3。

## 局限

- 小模型用了可能反而变差。
- 写出来的步骤不一定是模型真正的计算过程，步骤错了，答案也可能碰巧是对的。
