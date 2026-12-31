---
schema: 1
type: paper
placeholder: true
title: Drop the RNN, keep only attention
summary: The Transformer models sequences with attention alone. Training runs in parallel, and it beat the best results of its time on English to German and English to French translation.
date: '2026-12-31T09:00:00+08:00'
channel: llm
tags: [Transformer, Attention, Machine translation]
images:
- src: https://arxiv.org/html/1706.03762v7/Figures/ModalNet-21.png
  caption: "Figure 1: the Transformer architecture"
  from: https://arxiv.org/html/1706.03762v7
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://arxiv.org/html/1706.03762v7/Figures/ModalNet-19.png
  caption: "Figure 2, left: scaled dot-product attention"
  from: https://arxiv.org/html/1706.03762v7
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
- src: https://arxiv.org/html/1706.03762v7/Figures/ModalNet-20.png
  caption: "Figure 2, right: multi-head attention"
  from: https://arxiv.org/html/1706.03762v7
  license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
highlights: ['No recurrence, no convolution, only attention', 'WMT14: 28.4 BLEU English to German, 41.8 English to French', The English to French model trained for 3.5 days on 8 GPUs]
source:
  platform: arxiv
  id: '1706.03762'
  url: https://arxiv.org/abs/1706.03762
  title: Attention Is All You Need
  authors: [Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Lukasz Kaiser, Illia Polosukhin]
  published: '2017-06-12'
paper:
  venue: NeurIPS 2017
  affiliations: [Google Brain, Google Research, University of Toronto]
  pdf: https://arxiv.org/pdf/1706.03762
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Earlier models read a sentence one word at a time. The Transformer lets every word see the whole sentence at once, which makes training much faster and the results better.

## Why it matters

In an RNN, step $t$ has to wait for step $t-1$, so GPUs cannot work in parallel and long sentences suffer most. The Transformer removes that limit. BERT and the GPT series are both built on it.

## How it works

The core is scaled dot-product attention. Each word produces a query $Q$, a key $K$ and a value $V$. How well a query matches each key decides how much to take from each word:

$$
\mathrm{Attention}(Q, K, V) = \mathrm{softmax}\left(\frac{QK^\top}{\sqrt{d_k}}\right)V
$$

Dividing by $\sqrt{d_k}$ stops the dot products from growing so large that the softmax gradient becomes tiny.

Two other choices matter:

- **Multi-head attention** runs several attentions side by side, so different heads can follow different relations.
- **Positional encoding** adds position to the word vectors, because attention itself ignores order.


## Results

| Task | BLEU |
| --- | --- |
| WMT14 English to German | 28.4 |
| WMT14 English to French | 41.8 |

The English to German score is more than 2 BLEU above the previous best, ensembles included. The model also works well on English constituency parsing.

## Limits

The cost of attention grows with the square of the sequence length, so long texts are expensive. Much later work, such as FlashAttention, tackles exactly this.
