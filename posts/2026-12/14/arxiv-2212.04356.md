---
schema: 1
type: paper
placeholder: true
date: 2026-12-14T20:00:00+08:00
title: 听 68 万小时网络音频，练出通用听写
summary: Whisper 用 68 万小时多语言网络音频做弱监督训练，不用微调就能适应新场景，准确度和稳健性接近人类。
channel: audio
tags: [Whisper, 语音识别, 弱监督]
highlights:
  - 68 万小时多语言训练数据
  - 不微调也能用在新数据集上
  - 模型和推理代码开源
source:
  platform: arxiv
  id: "2212.04356"
  url: https://arxiv.org/abs/2212.04356
  title: Robust Speech Recognition via Large-Scale Weak Supervision
  authors: [Alec Radford, Jong Wook Kim, Tao Xu, Greg Brockman, Christine McLeavey, Ilya Sutskever]
  published: 2022-12-06
paper:
  affiliations: [OpenAI]
  pdf: https://arxiv.org/pdf/2212.04356
  code: https://github.com/openai/whisper
generator:
  name: 示例
  model: claude-opus-5-6
---

> 这是用来测试网站的示例解读，由 AI 根据论文摘要和常识写成，没有对照原文全文核对，请以原论文为准。

## 一句话讲清楚

不追求精标数据，直接用海量网络音频和对应的文字训练，换来在真实环境里更稳定的识别。

## 为什么重要

很多语音模型在自己的测试集上很强，换一种口音或噪声就明显变差。Whisper 说明数据的规模和多样性可以带来稳健性。

## 怎么做的

- **模型**：标准的编码器加解码器 Transformer，输入是对数梅尔频谱，输出是文字。
- **多任务**：用特殊标记告诉模型语言和任务，同一个模型可以识别、翻译成英文、判断语种和标注时间。
- **数据**：音频配上网络上已有的文字，经过自动过滤，不做人工精标。

## 结果

零样本使用时，它常常能与此前的全监督模型竞争，准确度和稳健性接近人类。

## 局限

- 遇到静音或噪声时，可能编出没有说过的话。
- 数据少的语言，错误率明显更高。
