---
schema: 1
type: paper
placeholder: true
title: Show the steps and the model starts to reason
summary: Writing out intermediate steps in the prompt clearly improves how large models reason. With just 8 examples, a 540B model set a new best result on GSM8K.
date: '2026-12-24T10:00:00+08:00'
channel: llm
tags: [Chain-of-thought, Prompting, Reasoning]
highlights: ['No training, just show the thinking', 8 examples set a new best on GSM8K, Works clearly only when the model is large enough]
source:
  platform: arxiv
  id: '2201.11903'
  url: https://arxiv.org/abs/2201.11903
  title: Chain-of-Thought Prompting Elicits Reasoning in Large Language Models
  authors: [Jason Wei, Xuezhi Wang, Dale Schuurmans, Maarten Bosma, Brian Ichter, Fei Xia, Ed Chi, Quoc Le, Denny Zhou]
  published: '2022-01-28'
paper:
  venue: NeurIPS 2022
  affiliations: [Google Research]
  pdf: https://arxiv.org/pdf/2201.11903
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Give examples that show the working as well as the answer, and the model will also work through a new question before answering.

## Why it matters

It shows that some reasoning ability is already present in large models and only needs the right prompt to bring it out. Models later trained specifically to reason follow the same idea of thinking before answering.

## How it works

A standard example:

```text
Q: Sam has 5 balls and buys 2 cans of 3 balls each. How many now?
A: 11
```

A chain-of-thought example:

```text
Q: Sam has 5 balls and buys 2 cans of 3 balls each. How many now?
A: Sam starts with 5. 2 cans of 3 make 6. 5 + 6 = 11. The answer is 11.
```

## Results

- Arithmetic, commonsense and symbolic reasoning all improve across three large models.
- A 540B-parameter model with 8 chain-of-thought examples beats a fine-tuned GPT-3 with a verifier on GSM8K.

## Limits

- Small models can do worse with it.
- The written steps are not necessarily how the model got there, and wrong steps can still end in the right answer.
