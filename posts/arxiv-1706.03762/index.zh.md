---
title: 扔掉 RNN，只留注意力
summary: Transformer 只靠注意力机制做序列建模，训练可以充分并行，在英德、英法翻译上都超过了当时的最好结果。
tags: [Transformer, 注意力机制, 机器翻译]
highlights: [去掉循环和卷积，只用注意力, WMT14 英德翻译 28.4 BLEU，英法 41.8 BLEU, 英法模型在 8 块 GPU 上训练 3.5 天]
images:
- src: https://arxiv.org/html/1706.03762v7/Figures/ModalNet-21.png
  caption: "图 1：Transformer 的整体结构"
  from: https://arxiv.org/html/1706.03762v7
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://arxiv.org/html/1706.03762v7/Figures/ModalNet-19.png
  caption: "图 2 左：缩放点积注意力"
  from: https://arxiv.org/html/1706.03762v7
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://arxiv.org/html/1706.03762v7/Figures/ModalNet-20.png
  caption: "图 2 右：多头注意力"
  from: https://arxiv.org/html/1706.03762v7
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

以前处理句子要一个词一个词地读，Transformer 让每个词同时看到整句话，所以训练快得多，效果也更好。

## 为什么重要

RNN 的第 $t$ 步必须等第 $t-1$ 步算完，很难利用 GPU 的并行能力，句子越长越吃亏。Transformer 去掉了这个限制，后来的 BERT 和 GPT 系列都建立在它之上。

## 怎么做的

核心是缩放点积注意力。每个词产生查询 $Q$、键 $K$ 和值 $V$，用查询和键的相似度决定从哪些词取多少信息：

$$
\mathrm{Attention}(Q, K, V) = \mathrm{softmax}\left(\frac{QK^\top}{\sqrt{d_k}}\right)V
$$

除以 $\sqrt{d_k}$ 是为了避免点积过大，使 softmax 的梯度变得太小。

另外两个关键设计：

- **多头注意力**：同时做多组注意力，让不同的头关注不同的关系。
- **位置编码**：注意力本身不分先后，所以要把位置信息加到词向量里。


## 结果

| 任务 | BLEU |
| --- | --- |
| WMT14 英译德 | 28.4 |
| WMT14 英译法 | 41.8 |

英译德的成绩比此前最好的结果（包括集成模型）高 2 BLEU 以上。模型用在英语句法分析上也有效。

## 局限

注意力的计算量随序列长度平方增长，处理长文本很贵。之后有大量工作专门解决这个问题，例如 FlashAttention。
