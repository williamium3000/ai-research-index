---
schema: 1
type: paper
placeholder: true
title: Teach robot actions as if they were a language
summary: RT-2 writes robot actions as text tokens and trains a vision-language model on them together with web data, so a robot can follow instructions it never saw in training.
date: '2026-12-08T11:30:00+08:00'
channel: robotics
tags: [RT-2, VLA, Robot control]
images:
- src: https://arxiv.org/html/2307.15818v1/rt2_teaser.png
  caption: "Figure 1: RT-2 overview"
  from: https://arxiv.org/html/2307.15818v1
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://arxiv.org/html/2307.15818v1/figures/RT2-capabilities-dm.png
  caption: "Figure 2: examples of what RT-2 can do"
  from: https://arxiv.org/html/2307.15818v1
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://arxiv.org/html/2307.15818v1/figures/rt2_overall_wide_dm.png
  caption: "Figure 4: results on seen and unseen tasks"
  from: https://arxiv.org/html/2307.15818v1
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
highlights: ['Actions become text tokens, trained with web data', 'About 6,000 evaluation trials', Follows instructions absent from the robot data]
source:
  platform: arxiv
  id: '2307.15818'
  url: https://arxiv.org/abs/2307.15818
  title: 'RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control'
  authors: [Anthony Brohan, Noah Brown, Justice Carbajal, Yevgen Chebotar, Xi Chen, Krzysztof Choromanski, Tianli Ding, Danny Driess]
  published: '2023-07-28'
paper:
  affiliations: [Google DeepMind]
  pdf: https://arxiv.org/pdf/2307.15818
  project: https://robotics-transformer2.github.io
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Large models are good at producing text, so write robot actions as text too, and let one model both describe images and control an arm.

## Why it matters

Robot data is expensive, while images and text on the web are plentiful. RT-2 brings common sense learned from the web into robot control. The paper also names this class of model: vision-language-action (VLA). It has 54 authors, and only the first 8 are listed here.

## How it works

1. Start from a vision-language model that is already trained.
2. Turn the arm's movement, rotation and gripper state into discrete values, written as a string of tokens.
3. Fine-tune on robot trajectories and visual question answering together, so web knowledge is not forgotten.

## Results

- It generalises clearly better to objects it has not seen.
- It can follow instructions that are not in the training data, such as placing an object on a particular number or icon.
- With chain-of-thought it can reason over several steps, such as choosing a rock as an improvised hammer or an energy drink for someone who is tired.

## Limits

- It does not learn new physical motions; it applies existing ones in new situations.
- The model is large, so real-time control is costly to compute.
