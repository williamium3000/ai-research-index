---
schema: 1
type: paper
placeholder: true
title: Fine-tune with 1 in 10,000 parameters
summary: LoRA freezes the original model and trains only small low-rank matrices beside it. On GPT-3 175B this cuts trainable parameters 10,000 times and GPU memory 3 times.
date: '2026-12-31T10:30:00+08:00'
channel: llm
tags: [LoRA, Parameter-efficient fine-tuning, Low-rank methods]
cover: fig2-gpt3.png
images:
- src: fig2-gpt3.png
  caption: "Figure 2: accuracy against trainable parameters on GPT-3 175B"
  from: https://github.com/microsoft/LoRA
  license: https://github.com/microsoft/LoRA/blob/main/LICENSE.md
- src: table3-gpt2.png
  caption: "Table 3: GPT-2 results on the E2E NLG Challenge"
  from: https://github.com/microsoft/LoRA
  license: https://github.com/microsoft/LoRA/blob/main/LICENSE.md
- src: table2-glue.png
  caption: "Table 2: RoBERTa and DeBERTa results on GLUE"
  from: https://github.com/microsoft/LoRA
  license: https://github.com/microsoft/LoRA/blob/main/LICENSE.md
highlights: ['10,000 times fewer trainable parameters', 3 times less GPU memory, No extra latency once the weights are merged]
source:
  platform: arxiv
  id: '2106.09685'
  url: https://arxiv.org/abs/2106.09685
  title: 'LoRA: Low-Rank Adaptation of Large Language Models'
  authors: [Edward J. Hu, Yelong Shen, Phillip Wallis, Zeyuan Allen-Zhu, Yuanzhi Li, Shean Wang, Lu Wang, Weizhu Chen]
  published: '2021-06-17'
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
paper:
  venue: ICLR 2022
  affiliations: [Microsoft]
  pdf: https://arxiv.org/pdf/2106.09685
  code: https://github.com/microsoft/LoRA
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Leave the original weights alone, add two very small matrices beside them, and train only those.

## Why it matters

Fully fine-tuning a 175B model means storing a complete copy of the weights for every task. With LoRA each task needs only a small add-on, and switching tasks is quick.

## How it works

If the change caused by fine-tuning is low-rank, it can be split into two small matrices:

$$
W' = W + BA,\quad B \in \mathbb{R}^{d \times r},\ A \in \mathbb{R}^{r \times k},\ r \ll \min(d, k)
$$

- $W$ is frozen; only $A$ and $B$ are updated.
- $B$ starts at zero, so training begins from exactly the original model.
- For inference, $BA$ is added back into $W$, so the cost does not change.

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

## Results

According to the abstract, it performs on par with full fine-tuning on RoBERTa, DeBERTa, GPT-2 and GPT-3, and sometimes better.

## Limits

- You have to choose the rank $r$ and where to insert the matrices.
- Once merged, it is awkward to mix different tasks' LoRAs in one batch.
