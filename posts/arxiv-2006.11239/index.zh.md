---
title: 先学会去噪，就学会了画画
summary: DDPM 把生成图像变成一步步去掉噪声，训练目标简单到只是预测噪声，在 CIFAR10 上取得 3.17 的 FID。
tags: [扩散模型, 图像生成, 去噪]
highlights: [训练目标就是预测加进去的噪声, CIFAR10 无条件生成 FID 3.17, LSUN 256×256 的质量接近 ProgressiveGAN]
images:
- src: https://ar5iv.labs.arxiv.org/html/2006.11239/assets/images/celebahq256_header_image_4x4.png
  caption: "图 1 左：CelebA-HQ 模型生成的样本"
  from: https://ar5iv.labs.arxiv.org/html/2006.11239
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://ar5iv.labs.arxiv.org/html/2006.11239/assets/x1.png
  caption: "图 1 右：CIFAR10 模型生成的样本"
  from: https://ar5iv.labs.arxiv.org/html/2006.11239
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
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
