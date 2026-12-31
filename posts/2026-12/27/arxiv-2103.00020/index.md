---
schema: 1
type: paper
placeholder: true
title: Recognise what is in a picture without ever seeing its label
summary: CLIP trains on 400 million image and text pairs from the web. Without using any ImageNet training examples, its zero-shot accuracy matches the original ResNet-50.
date: '2026-12-27T16:40:00+08:00'
channel: multimodal
tags: [CLIP, Contrastive learning, Zero-shot]
cover: fig1-overview.png
images:
- src: fig1-overview.png
  caption: "Figure 1: the training objective and zero-shot classification"
  from: https://github.com/openai/CLIP
  license: https://github.com/openai/CLIP/blob/main/LICENSE
highlights: [Trained on 400 million image and text pairs, 'Zero-shot, it matches ResNet-50 on ImageNet', Tested on more than 30 vision datasets]
source:
  platform: arxiv
  id: '2103.00020'
  url: https://arxiv.org/abs/2103.00020
  title: Learning Transferable Visual Models From Natural Language Supervision
  authors: [Alec Radford, Jong Wook Kim, Chris Hallacy, Aditya Ramesh, Gabriel Goh, Sandhini Agarwal, Girish Sastry, Amanda Askell, Pamela Mishkin, Jack Clark, Gretchen Krueger, Ilya Sutskever]
  published: '2021-02-26'
paper:
  venue: ICML 2021
  affiliations: [OpenAI]
  pdf: https://arxiv.org/pdf/2103.00020
  code: https://github.com/openai/CLIP
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Rather than memorising fixed categories, the model learns which sentence goes with which image. To recognise something new, just describe it.

## Why it matters

Traditional vision models know only the categories fixed at training time, and adding one means labelling more data. CLIP replaces categories with natural language, and many later text-to-image and multimodal models use it to understand text and images.

## How it works

One encoder turns images into vectors and another does the same for text. With $N$ pairs in a batch, training makes the $N$ correct pairs the most similar and the other $N^2 - N$ the least.

To classify with no training examples:

1. Write each category as a sentence, such as "a photo of a dog".
2. Compute how similar the image is to each sentence.
3. Pick the closest one.

## Results

- It matches the original ResNet-50 on ImageNet without using the 1.28 million training images.
- It transfers well to most of more than 30 datasets, covering tasks such as reading text, recognising actions and geo-localisation.

## Limits

- It is weaker on abstract tasks such as counting, and on very fine-grained categories.
- Its training data comes from the web and carries the social biases found there.
