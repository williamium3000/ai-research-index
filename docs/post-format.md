# Post 格式规范（schema 1）

> 状态：草案，等 william 选定实现方案后定稿。

一个 post = 一篇论文 + 它的中文解读。写 post 的一方（论文引擎或人）和渲染 post 的一方（网站）只通过这份规范对接。

## 存放位置

所有 post 放在 `ai-research-index` 仓库的 **`posts` 分支**，与前端代码所在的 `main` 分支互相独立（没有共同历史）。

```
posts/
  2026-12/                        # 发布月份 YYYY-MM，取自 frontmatter 的 date
    arxiv-2412.01234/             # 形式 A：folder，folder 名就是 slug
      index.md                    #   固定叫 index.md
      cover.png                   #   资源随意命名，可以放子目录
      figs/method.svg
    arxiv-2412.05678.md           # 形式 B：单个 md，文件名（去掉 .md）就是 slug
```

- 有本地图片就用 folder，没有就用单个 md。两种形式的内容规则完全一样。
- **slug** 推荐 `<source>-<论文 id>`，例如 `arxiv-1706.03762`、`openreview-AbC123`。只能用 `A-Z a-z 0-9 . _ -`，且以字母或数字开头。
- slug 在整个 `posts/` 下必须唯一（不区分大小写），它同时是网址 `/p/<slug>/`。引擎判断“这篇收录过没有”，只需查 slug 是否存在。
- arXiv 的 slug 和 id 都不带版本号（`v2`）。更新解读时直接改原文件，不要新建。

## 完整示例

```markdown
---
schema: 1
title: 扔掉 RNN，只留注意力
summary: Transformer 只靠注意力机制做序列建模，训练可以完全并行，翻译效果还更好。
date: 2026-12-31T09:00:00+08:00
channel: llm
tags: [Transformer, 注意力机制, 机器翻译]
cover: cover.png
images:
  - src: figs/architecture.png
    caption: 整体结构：左边编码器，右边解码器
  - src: figs/attention.png
highlights:
  - 完全去掉循环和卷积
  - WMT14 英德翻译 28.4 BLEU
paper:
  title: Attention Is All You Need
  authors: [Ashish Vaswani, Noam Shazeer]
  affiliations: [Google Brain, Google Research]
  published: 2017-06-12
  venue: NeurIPS 2017
  source: arxiv
  id: "1706.03762"
  url: https://arxiv.org/abs/1706.03762
  pdf: https://arxiv.org/pdf/1706.03762
  code: https://github.com/tensorflow/tensor2tensor
generator:
  name: pie
  model: claude-opus-5-6
---

## 一句话讲清楚

正文从这里开始……
```

## Frontmatter 字段

| 字段 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| `schema` | 是 | 整数 | 目前固定为 `1` |
| `title` | 是 | 字符串 | 卡片标题，写给人看的一句话，不是论文原题。建议 20 字以内，上限 60 |
| `summary` | 是 | 字符串 | 一两句话的摘要，用于搜索、RSS 和分享。上限 200 字 |
| `date` | 是 | 日期或带时区的 ISO 8601 时间 | post 的发布时间，feed 按它倒序 |
| `paper` | 是 | 对象 | 见下表 |
| `channel` | 否 | 字符串 | 顶部频道，取值见下。缺省 `other` |
| `tags` | 否 | 字符串列表 | 最多 8 个，不带 `#` |
| `cover` | 否 | 图片路径 | 卡片封面。缺省取 `images` 第一张；都没有时网站用标题生成文字封面 |
| `images` | 否 | `{src, caption?}` 列表 | 详情页左侧的轮播图，最多 18 张。封面不在其中时会自动排到第一张 |
| `highlights` | 否 | 字符串列表 | 要点，最多 5 条，显示在正文上方 |
| `lang` | 否 | 字符串 | 正文语言，缺省 `zh-CN` |
| `draft` | 否 | 布尔 | `true` 时校验但不发布 |
| `generator` | 否 | `{name, model?}` | 解读由谁生成，会显示在页面底部 |

`paper` 的字段：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 是 | 论文原题 |
| `authors` | 是 | 作者列表，按原顺序，至少一位 |
| `url` | 是 | 论文主页，`http(s)` |
| `source` | 否 | 来源，小写，如 `arxiv`、`openreview`、`acl`、`blog` |
| `id` | 否 | 来源内的 id。**必须加引号**，否则 YAML 会把 `2412.01230` 读成数字并丢掉末尾的 0 |
| `published` | 否 | 论文首次公开日期 `YYYY-MM-DD` |
| `venue` | 否 | 会议或期刊 |
| `affiliations` | 否 | 机构列表 |
| `pdf` / `code` / `project` | 否 | 相关链接，`http(s)` |

`channel` 取值：`llm` 大模型、`agent` 智能体、`multimodal` 多模态、`vision` 视觉、`generation` 生成、`rl` 强化学习、`robotics` 具身、`audio` 语音、`systems` 系统、`theory` 理论、`science` AI4Science、`other` 其他。

不认识的字段会被忽略，所以引擎可以附带自己的字段。

## 正文

- CommonMark，加上 GFM 表格和删除线。标题从 `##` 开始，页面标题由 `title` 生成。
- 公式：行内 `$...$`，独立成行 `$$...$$`，由 KaTeX 渲染。
- 代码块请标语言。
- **不支持原始 HTML**，会按文字显示。解读由模型根据外部论文生成，这样可以防止注入。
- 独占一段的图片会渲染成带图注的插图，图注取 alt 文本：`![图注](figs/method.png)`。
- 推荐结构（不强制）：一句话讲清楚 → 为什么重要 → 怎么做的 → 结果 → 局限。

## 图片与资源

- 路径相对于 `index.md`，不能以 `/` 开头，不能用 `..` 跳出 folder。单个 md 只能引用 `https://` 图片。
- 支持 `png jpg jpeg webp gif avif svg`。单个文件不超过 5 MB，建议长边不超过 2000px。
- 封面在卡片里的宽高比会限制在 3:4 到 4:3 之间，超出部分裁掉；竖图最像小红书。

## 校验

在 `main` 分支的代码里：

```bash
npm ci
npm run validate -- <posts 分支的本地目录>
```

有错误时退出码为 1，并逐条列出文件和原因。网站构建时会跳过不合格的 post 并给出警告，不会因为一篇坏 post 让整站发布失败。

## 版本

增加可选字段不改版本号。改变已有字段的含义或新增必填字段时，`schema` 加 1，网站同时兼容旧版本。
