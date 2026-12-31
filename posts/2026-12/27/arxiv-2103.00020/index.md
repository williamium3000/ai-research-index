---
schema: 1
type: paper
placeholder: true
date: 2026-12-27T16:40:00+08:00
title: 没见过标签，也能认出图里是什么
summary: CLIP 用 4 亿对网络图文训练，不看任何 ImageNet 训练样本，零样本准确率就能追平原版 ResNet-50。
channel: multimodal
tags: [CLIP, 对比学习, 零样本]
cover: cover.svg
images:
  - src: cover.svg
    caption: 一个批次内的图文相似度矩阵（自绘示意图）
highlights:
  - 用 4 亿对图文训练
  - 零样本追平 ResNet-50 的 ImageNet 准确率
  - 在 30 多个视觉数据集上评测
source:
  platform: arxiv
  id: "2103.00020"
  url: https://arxiv.org/abs/2103.00020
  title: Learning Transferable Visual Models From Natural Language Supervision
  authors: [Alec Radford, Jong Wook Kim, Chris Hallacy, Aditya Ramesh, Gabriel Goh, Sandhini Agarwal, Girish Sastry, Amanda Askell, Pamela Mishkin, Jack Clark, Gretchen Krueger, Ilya Sutskever]
  published: 2021-02-26
paper:
  venue: ICML 2021
  affiliations: [OpenAI]
  pdf: https://arxiv.org/pdf/2103.00020
  code: https://github.com/openai/CLIP
generator:
  name: 示例
  model: claude-opus-5-6
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

不再让模型背固定的类别，而是让它判断哪句话和哪张图匹配。想识别新东西，写一句描述就行。

## 为什么重要

传统视觉模型只能识别训练时定好的类别，增加一类就要重新标注。CLIP 把类别换成了自然语言，后来很多文生图和多模态模型都用它理解文字和图像。

## 怎么做的

图像和文字各用一个编码器变成向量。一个批次有 $N$ 对图文，训练目标是让 $N$ 个正确配对的相似度最高，其余 $N^2 - N$ 个最低。

零样本分类时：

1. 把类别写成句子，例如“一张狗的照片”。
2. 分别计算图像与每个句子的相似度。
3. 取最相似的句子作为答案。

## 结果

- 不使用 ImageNet 的 128 万张训练图，准确率与原版 ResNet-50 持平。
- 在文字识别、动作识别、地理定位等 30 多个数据集上，多数任务都有不错的迁移效果。

## 局限

- 计数等抽象任务，以及很细的分类，表现较弱。
- 训练数据来自网络，会带入其中的社会偏见。
