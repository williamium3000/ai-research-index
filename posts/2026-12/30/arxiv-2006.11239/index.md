---
schema: 1
type: paper
placeholder: true
date: 2026-12-30T09:20:00+08:00
title: 先学会去噪，就学会了画画
summary: DDPM 把生成图像变成一步步去掉噪声，训练目标简单到只是预测噪声，在 CIFAR10 上取得 3.17 的 FID。
channel: generation
tags: [扩散模型, 图像生成, 去噪]
cover: cover.svg
images:
  - src: cover.svg
    caption: 反向过程逐步去噪（自绘示意图）
highlights:
  - 训练目标就是预测加进去的噪声
  - CIFAR10 无条件生成 FID 3.17
  - LSUN 256×256 的质量接近 ProgressiveGAN
source:
  platform: arxiv
  id: "2006.11239"
  url: https://arxiv.org/abs/2006.11239
  title: Denoising Diffusion Probabilistic Models
  authors: [Jonathan Ho, Ajay Jain, Pieter Abbeel]
  published: 2020-06-19
paper:
  venue: NeurIPS 2020
  affiliations: [UC Berkeley]
  pdf: https://arxiv.org/pdf/2006.11239
  code: https://github.com/hojonathanho/diffusion
generator:
  name: 示例
  model: claude-opus-5-6
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

不断给图像加噪声很容易，让网络学会反过来去噪，就得到了一个生成模型。

## 为什么重要

它证明扩散模型能生成高质量图像，而且训练比 GAN 稳定。后来的 Stable Diffusion 等模型都沿着这条路线发展。

## 怎么做的

**加噪**：按固定的计划加入高斯噪声，任意一步都能直接算出来：

$$
x_t = \sqrt{\bar\alpha_t}\,x_0 + \sqrt{1-\bar\alpha_t}\,\epsilon,\quad \epsilon \sim \mathcal{N}(0, I)
$$

**去噪**：训练网络 $\epsilon_\theta$ 猜出加了什么噪声：

$$
L_{\text{simple}} = \mathbb{E}_{t, x_0, \epsilon}\left[\lVert \epsilon - \epsilon_\theta(x_t, t) \rVert^2\right]
$$

生成时从纯噪声开始，反复去噪。

## 结果

| 数据集 | Inception Score | FID |
| --- | --- | --- |
| CIFAR10（无条件） | 9.46 | 3.17 |

## 局限

采样要走很多步，比 GAN 慢得多。加速采样成了之后几年的重要研究方向。
