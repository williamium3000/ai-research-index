---
schema: 1
type: paper
placeholder: true
title: Let the model act while it thinks
summary: ReAct has a language model alternate between reasoning and acting, looking things up when unsure. It hallucinates less and clearly beats imitation and reinforcement learning on interactive tasks.
date: '2026-12-31T11:15:00+08:00'
channel: agent
tags: [ReAct, Tool use, Reasoning]
highlights: ['Think, look it up, then think again', Success rate up 34 points on ALFWorld, Success rate up 10 points on WebShop]
source:
  platform: arxiv
  id: '2210.03629'
  url: https://arxiv.org/abs/2210.03629
  title: 'ReAct: Synergizing Reasoning and Acting in Language Models'
  authors: [Shunyu Yao, Jeffrey Zhao, Dian Yu, Nan Du, Izhak Shafran, Karthik Narasimhan, Yuan Cao]
  published: '2022-10-06'
paper:
  venue: ICLR 2023
  affiliations: [Princeton University, Google Research]
  pdf: https://arxiv.org/pdf/2210.03629
  project: https://react-lm.github.io
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Interleave thinking and doing in the prompt, and a model can reason while it looks things up or operates an environment.

## Why it matters

A model that only reasons cannot see outside information and tends to make things up. One that only acts has no plan and cannot adjust when something goes wrong. The loop inside most agent frameworks today still resembles ReAct.

## How it works

The model keeps producing three kinds of text:

1. **Thought**: assess the situation and decide what to do next.
2. **Action**: call a tool, for example search Wikipedia.
3. **Observation**: put what the tool returned back into the context.

```text
Thought: I need to find out who directed this film first.
Action: Search[film title]
Observation: ... directed by A ...
Thought: Next, look up the year A was born.
```

No training is needed, only one or two examples in the prompt.

## Results

| Task | Gain over imitation and reinforcement learning |
| --- | --- |
| ALFWorld | Success rate +34 points |
| WebShop | Success rate +10 points |

On HotpotQA and Fever, using a Wikipedia API reduces the hallucination and error propagation common in chain-of-thought.

## Limits

- Every step calls the model, which is slow and costly.
- When a tool returns nothing useful, the model can repeat the same step.
