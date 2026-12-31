---
title: 把机器人动作当成一种语言来学
summary: RT-2 把机器人动作写成文字标记，和网络图文一起训练视觉语言模型，让机器人能听懂训练中没见过的指令。
tags: [RT-2, VLA, 机器人控制]
highlights: [动作也写成文字标记，与图文一起训练, '约 6,000 次真机评测', 能执行机器人数据里没有的指令]
images:
- src: https://arxiv.org/html/2307.15818v1/rt2_teaser.png
  caption: "图 1：RT-2 总览"
  from: https://arxiv.org/html/2307.15818v1
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://arxiv.org/html/2307.15818v1/figures/RT2-capabilities-dm.png
  caption: "图 2：RT-2 能完成的任务示例"
  from: https://arxiv.org/html/2307.15818v1
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://arxiv.org/html/2307.15818v1/figures/rt2_overall_wide_dm.png
  caption: "图 4：在见过和没见过的任务上的表现"
  from: https://arxiv.org/html/2307.15818v1
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

既然大模型擅长输出文字，就把机器人的动作也写成文字，让同一个模型既看图说话又控制机械臂。

## 为什么重要

机器人数据很贵，网络上的图文却很多。RT-2 把从网络学到的常识带到了机器人控制里，“视觉-语言-动作”（VLA）模型这个名字也由它提出。论文共有 54 位作者，本页只列出前 8 位。

## 怎么做的

1. 从已经训练好的视觉语言模型开始。
2. 把机械臂的位移、旋转和夹爪开合离散化，写成一串标记。
3. 用机器人轨迹和视觉问答数据一起微调，避免忘掉网络知识。

## 结果

- 对没见过的物体，泛化能力明显提高。
- 能执行训练数据里没有的指令，例如把物体放到某个数字或图标上。
- 加上思维链后，能做多步判断，例如挑一块石头当临时锤子，或给疲惫的人拿能量饮料。

## 局限

- 它不会学到新的物理动作，只是把已有动作用在新场景里。
- 模型很大，实时控制的计算成本高。
