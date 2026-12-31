---
schema: 1
type: paper
placeholder: true
date: 2026-12-29T14:00:00+08:00
title: 注意力慢，问题出在搬数据
summary: FlashAttention 通过分块计算减少 GPU 显存读写，结果和标准注意力完全一致，GPT-2 训练提速 3 倍。
channel: systems
tags: [FlashAttention, GPU 优化, 长上下文]
highlights:
  - 不做近似，只减少显存读写
  - GPT-2（1K 长度）训练提速 3 倍
  - Long-Range Arena 提速 2.4 倍
source:
  platform: arxiv
  id: "2205.14135"
  url: https://arxiv.org/abs/2205.14135
  title: "FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness"
  authors: [Tri Dao, Daniel Y. Fu, Stefano Ermon, Atri Rudra, Christopher Ré]
  published: 2022-05-27
paper:
  venue: NeurIPS 2022
  affiliations: [Stanford University, University at Buffalo]
  pdf: https://arxiv.org/pdf/2205.14135
  code: https://github.com/Dao-AILab/flash-attention
generator:
  name: 示例
  model: claude-opus-5-6
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

GPU 算得很快，但读写显存慢。FlashAttention 把注意力切成小块，尽量在片上高速缓存里算完，省下大量搬运时间。

## 为什么重要

此前很多工作用近似方法降低计算量，但实际运行往往没有变快。这篇论文指出瓶颈在读写，而不只在计算。

## 怎么做的

- **分块**：把 $Q$、$K$、$V$ 切成能放进 SRAM 的小块，逐块计算 softmax 并累计结果。
- **不存中间矩阵**：标准做法要把 $N \times N$ 的注意力矩阵写进显存，这里不写，反向传播时再重新计算。

所以它的结果是精确的，额外显存随长度线性增长。

## 结果

| 场景 | 效果 |
| --- | --- |
| BERT-large（512） | 比 MLPerf 1.1 训练纪录快 15% |
| GPT-2（1K） | 快 3 倍 |
| Long-Range Arena（1K 到 4K） | 快 2.4 倍 |
| Path-X（16K） | 准确率 61.4%，首个超过随机水平的 Transformer |

## 局限

- 需要针对硬件写底层代码，移植到新硬件要重新优化。
- 计算量仍随长度平方增长，只是常数小了很多。
