---
schema: 1
type: paper
placeholder: true
title: Deeper networks are hard to train? Add a shortcut
summary: ResNet has every few layers learn only the change from their input. That made 152 layers trainable and won first place in ILSVRC 2015 classification.
date: '2026-12-20T15:10:00+08:00'
channel: vision
tags: [ResNet, Residual connections, Image classification]
cover: cover.svg
images:
- {src: cover.svg, caption: A residual block (our own illustration)}
highlights: ['152 layers: 8 times deeper than VGG, yet less computation', 3.57% error on the ImageNet test set (ensemble), 28% relative improvement on COCO detection]
source:
  platform: arxiv
  id: '1512.03385'
  url: https://arxiv.org/abs/1512.03385
  title: Deep Residual Learning for Image Recognition
  authors: [Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun]
  published: '2015-12-10'
paper:
  venue: CVPR 2016
  affiliations: [Microsoft Research]
  pdf: https://arxiv.org/pdf/1512.03385
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Instead of having a few layers learn the full result, let them learn only the difference, then add the original input back.

## Why it matters

Before this, making a network deeper past some point made training error go up. That is not overfitting but difficulty in optimising. Residual connections solved it, and nearly every deep network now uses them, Transformers included.

## How it works

Say the mapping we want is $H(x)$. Have the network learn the residual instead:

$$
F(x) = H(x) - x,\quad y = F(x) + x
$$

If some layers are not needed, they can simply learn $F(x) = 0$, which is easier than learning an identity mapping. The shortcut adds no parameters, and gradients flow straight back along it.

## Results

- An ensemble reaches 3.57% error on the ImageNet test set.
- It also took first place in ILSVRC and COCO 2015 for ImageNet detection, ImageNet localisation, COCO detection and COCO segmentation.
- The authors analyse networks with 100 and 1000 layers on CIFAR-10.

## Limits

Deeper is not always better. Extremely deep networks gain little on small datasets and can overfit.
