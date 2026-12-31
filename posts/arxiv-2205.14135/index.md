---
schema: 1
type: paper
placeholder: true
title: Attention is slow because of data movement
summary: FlashAttention computes attention in blocks to cut GPU memory traffic. The result is identical to standard attention, and GPT-2 trains 3 times faster.
date: '2026-12-29T14:00:00+08:00'
channel: systems
tags: [FlashAttention, GPU optimisation, Long context]
cover: fig1-overview.jpg
images:
- src: fig1-overview.jpg
  caption: "Figure 1: memory hierarchy, block-by-block computation and time on GPT-2"
  from: https://github.com/Dao-AILab/flash-attention
  license: https://github.com/Dao-AILab/flash-attention/blob/main/LICENSE
- src: speedup-a100.jpg
  caption: "Speedup over standard PyTorch attention on an A100, by sequence length"
  from: https://github.com/Dao-AILab/flash-attention
  license: https://github.com/Dao-AILab/flash-attention/blob/main/LICENSE
- src: memory.jpg
  caption: "Memory saved, by sequence length"
  from: https://github.com/Dao-AILab/flash-attention
  license: https://github.com/Dao-AILab/flash-attention/blob/main/LICENSE
highlights: ['No approximation, just less memory traffic', GPT-2 (length 1K) trains 3 times faster, 2.4 times faster on Long-Range Arena]
source:
  platform: arxiv
  id: '2205.14135'
  url: https://arxiv.org/abs/2205.14135
  title: 'FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness'
  authors: [Tri Dao, Daniel Y. Fu, Stefano Ermon, Atri Rudra, Christopher Ré]
  published: '2022-05-27'
paper:
  venue: NeurIPS 2022
  affiliations: [Stanford University, University at Buffalo]
  pdf: https://arxiv.org/pdf/2205.14135
  code: https://github.com/Dao-AILab/flash-attention
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

GPUs compute fast but read and write memory slowly. FlashAttention cuts attention into small blocks and finishes as much as possible in fast on-chip memory.

## Why it matters

Many earlier methods approximated attention to reduce computation, yet often ran no faster in practice. This paper points out that the bottleneck is moving data, not only computing.

## How it works

- **Tiling**: split $Q$, $K$ and $V$ into blocks that fit in SRAM, compute the softmax block by block and accumulate the result.
- **No stored intermediate matrix**: the usual approach writes the $N \times N$ attention matrix to GPU memory. Here it is never written, and is recomputed in the backward pass.

The result is exact, and extra memory grows linearly with length.

## Results

| Setting | Effect |
| --- | --- |
| BERT-large (512) | 15% faster than the MLPerf 1.1 training record |
| GPT-2 (1K) | 3 times faster |
| Long-Range Arena (1K to 4K) | 2.4 times faster |
| Path-X (16K) | 61.4% accuracy, the first Transformer to beat chance |

## Limits

- It needs low-level code written for the hardware, and moving to new hardware means optimising again.
- Computation still grows with the square of the length; only the constant is much smaller.
