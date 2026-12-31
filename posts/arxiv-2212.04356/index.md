---
schema: 1
type: paper
placeholder: true
title: 680,000 hours of web audio make a general transcriber
summary: Whisper is trained with weak supervision on 680,000 hours of multilingual web audio. It adapts to new settings without fine-tuning, and its accuracy and robustness approach human level.
date: '2026-12-14T20:00:00+08:00'
channel: audio
tags: [Whisper, Speech recognition, Weak supervision]
cover: fig1-overview.png
images:
- src: fig1-overview.png
  caption: "Figure 1: training data, model and token format"
  from: https://github.com/openai/whisper
  license: https://github.com/openai/whisper/blob/main/LICENSE
highlights: ['680,000 hours of multilingual training audio', Works on new datasets without fine-tuning, Model and inference code are open]
source:
  platform: arxiv
  id: '2212.04356'
  url: https://arxiv.org/abs/2212.04356
  title: Robust Speech Recognition via Large-Scale Weak Supervision
  authors: [Alec Radford, Jong Wook Kim, Tao Xu, Greg Brockman, Christine McLeavey, Ilya Sutskever]
  published: '2022-12-06'
paper:
  affiliations: [OpenAI]
  pdf: https://arxiv.org/pdf/2212.04356
  code: https://github.com/openai/whisper
generator: {name: sample, model: claude-opus-5-6}
---

> This is a sample write-up for testing the site. AI wrote it from the paper's abstract and general knowledge, without checking the full text. Treat the paper as the authority.


## In one sentence

Skip the carefully labelled data and train directly on huge amounts of web audio with its text, and recognition holds up better in real conditions.

## Why it matters

Many speech models do well on their own test set, then get clearly worse with a different accent or some noise. Whisper shows that the scale and variety of data can bring robustness.

## How it works

- **Model**: a standard encoder-decoder Transformer that takes a log-Mel spectrogram and outputs text.
- **Many tasks**: special tokens tell the model the language and the task, so one model can transcribe, translate into English, identify the language and mark timestamps.
- **Data**: audio paired with text already on the web, filtered automatically rather than labelled by hand.

## Results

Used zero-shot, it is often competitive with earlier fully supervised models, and approaches human accuracy and robustness.

## Limits

- On silence or noise it can invent words nobody said.
- Error rates are clearly higher for languages with little data.
