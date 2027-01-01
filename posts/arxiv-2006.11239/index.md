---
schema: 1
type: paper
placeholder: true
title: Learn to remove noise and you learn to draw
tldr: DDPM turns image generation into removing noise step by step. The training goal is simply to predict the noise, and it reaches an FID of 3.17 on CIFAR10.
date: '2020-06-19'
area: generation
tags: [Diffusion models, Image generation, Denoising]
source:
  platform: arxiv
  id: '2006.11239'
  url: https://arxiv.org/abs/2006.11239
  title: Denoising Diffusion Probabilistic Models
  authors: [Jonathan Ho, Ajay Jain, Pieter Abbeel]
paper:
  venue: NeurIPS 2020
  affiliations: [UC Berkeley]
  pdf: https://arxiv.org/pdf/2006.11239
  code: https://github.com/hojonathanho/diffusion
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Adding noise to an image is easy. Teach a network to undo it and you have a generative model.

## Why it matters

It showed that diffusion models can produce high-quality images, with steadier training than GANs. Stable Diffusion and others followed this path.

## How it works

**Adding noise**: Gaussian noise is added on a fixed schedule, and any step can be computed directly:

$$
x_t = \sqrt{\bar\alpha_t}\,x_0 + \sqrt{1-\bar\alpha_t}\,\epsilon,\quad \epsilon \sim \mathcal{N}(0, I)
$$

**Removing noise**: a network $\epsilon_\theta$ is trained to guess what noise was added:

$$
L_{\text{simple}} = \mathbb{E}_{t, x_0, \epsilon}\left[\lVert \epsilon - \epsilon_\theta(x_t, t) \rVert^2\right]
$$

To generate, start from pure noise and denoise repeatedly.

## Results

| Dataset | Inception Score | FID |
| --- | --- | --- |
| CIFAR10 (unconditional) | 9.46 | 3.17 |

## Limits

Sampling takes many steps and is much slower than a GAN. Speeding it up became a major research topic in the years that followed.
