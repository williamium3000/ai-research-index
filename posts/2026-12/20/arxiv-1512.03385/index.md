---
schema: 1
type: paper
placeholder: true
date: 2026-12-20T15:10:00+08:00
title: 网络越深越难训？加条捷径就好
summary: ResNet 让每几层只学习相对输入的变化量，把可训练的深度推到 152 层，拿下 ILSVRC 2015 分类第一。
channel: vision
tags: [ResNet, 残差连接, 图像分类]
cover: cover.svg
images:
  - src: cover.svg
    caption: 残差块（自绘示意图）
highlights:
  - 152 层，深度是 VGG 的 8 倍，计算量反而更低
  - ImageNet 测试集错误率 3.57%（集成模型）
  - COCO 检测相对提升 28%
source:
  platform: arxiv
  id: "1512.03385"
  url: https://arxiv.org/abs/1512.03385
  title: Deep Residual Learning for Image Recognition
  authors: [Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun]
  published: 2015-12-10
paper:
  venue: CVPR 2016
  affiliations: [Microsoft Research]
  pdf: https://arxiv.org/pdf/1512.03385
generator:
  name: 示例
  model: claude-opus-5-6
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

与其让几层网络直接学出结果，不如让它们只学“还差多少”，再加上原来的输入。

## 为什么重要

此前网络加深到一定程度，训练误差反而上升。这不是过拟合，而是难以优化。残差连接解决了这个问题，现在几乎所有深层网络都在用，包括 Transformer。

## 怎么做的

设希望学到的映射是 $H(x)$，让网络改学残差：

$$
F(x) = H(x) - x,\quad y = F(x) + x
$$

如果某几层没有用，把 $F(x)$ 学成 0 就行，这比学出恒等映射容易。捷径不增加参数，梯度也能沿着它直接回传。

## 结果

- 集成模型在 ImageNet 测试集上的错误率是 3.57%。
- 同时拿下 ILSVRC 和 COCO 2015 的检测、ImageNet 定位、COCO 分割第一。
- 在 CIFAR-10 上分析了 100 层和 1000 层的网络。

## 局限

更深不一定总是更好。极深的网络在小数据集上收益有限，还可能过拟合。
