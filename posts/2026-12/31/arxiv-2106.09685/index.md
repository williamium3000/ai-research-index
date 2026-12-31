---
schema: 1
type: paper
placeholder: true
date: 2026-12-31T10:30:00+08:00
title: 微调大模型，只动万分之一的参数
summary: LoRA 冻结原模型，只训练插入的低秩矩阵。在 GPT-3 175B 上，可训练参数减少到万分之一，显存需求降为三分之一。
channel: llm
tags: [LoRA, 参数高效微调, 低秩分解]
cover: cover.svg
images:
  - src: cover.svg
    caption: 原权重冻结，只训练 A 和 B（自绘示意图）
highlights:
  - 可训练参数减少 10,000 倍
  - 显存需求降低 3 倍
  - 合并权重后推理没有额外延迟
source:
  platform: arxiv
  id: "2106.09685"
  url: https://arxiv.org/abs/2106.09685
  title: "LoRA: Low-Rank Adaptation of Large Language Models"
  authors: [Edward J. Hu, Yelong Shen, Phillip Wallis, Zeyuan Allen-Zhu, Yuanzhi Li, Shean Wang, Lu Wang, Weizhu Chen]
  published: 2021-06-17
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
paper:
  venue: ICLR 2022
  affiliations: [Microsoft]
  pdf: https://arxiv.org/pdf/2106.09685
  code: https://github.com/microsoft/LoRA
generator:
  name: 示例
  model: claude-opus-5-6
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

微调时不改原来的权重，只在旁边加两个很小的矩阵，训练它们就够了。

## 为什么重要

全量微调 175B 的模型，每个任务都要存一份完整权重。LoRA 让每个任务只需保存一小份增量，切换任务也很快。

## 怎么做的

假设微调带来的权重变化是低秩的，就可以把它拆成两个小矩阵：

$$
W' = W + BA,\quad B \in \mathbb{R}^{d \times r},\ A \in \mathbb{R}^{r \times k},\ r \ll \min(d, k)
$$

- $W$ 冻结，只更新 $A$ 和 $B$。
- $B$ 初始化为 0，所以训练开始时模型和原来完全一样。
- 推理时把 $BA$ 加回 $W$，计算量不变。

```python
class LoRALinear(nn.Module):
    def __init__(self, base, r=8, alpha=16):
        super().__init__()
        self.base = base.requires_grad_(False)
        self.A = nn.Parameter(torch.randn(r, base.in_features) * 0.01)
        self.B = nn.Parameter(torch.zeros(base.out_features, r))
        self.scale = alpha / r

    def forward(self, x):
        return self.base(x) + (x @ self.A.T @ self.B.T) * self.scale
```

## 结果

摘要称，它在 RoBERTa、DeBERTa、GPT-2 和 GPT-3 上的效果与全量微调相当，有时更好。

## 局限

- 秩 $r$ 和插入位置要自己选。
- 合并权重后，同一批数据里不方便混用不同任务的 LoRA。
