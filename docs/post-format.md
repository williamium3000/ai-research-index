# Post 格式规范（schema 1）

一个 post = 一条 AI 研究内容 + 它的中文解读。第一版只有论文（`type: paper`），之后会加入数据集、博客和热门 X 帖子，格式已为它们留好位置。写 post 的一方（引擎或人）和渲染 post 的一方（网站）只通过这份规范对接。

## 存放位置

所有 post 放在 `ai-research-index` 仓库的 **`posts` 分支**，与前端代码所在的 `main` 分支互相独立（没有共同历史）。

```
posts/
  2026-12/31/                     # 发布日期 YYYY-MM/DD，取 frontmatter 里 date 的前 10 个字符
    arxiv-2412.01234/             # 形式 A：folder，folder 名就是 slug
      index.md                    #   固定叫 index.md
      cover.png                   #   资源随意命名，可以放子目录
      figs/method.svg
    arxiv-2412.05678.md           # 形式 B：单个 md，文件名（去掉 .md）就是 slug
signals/
  2026-12/31.json                 # 可选：这一天所有 post 的推荐数据，见“推荐数据”
```

- 有本地图片就用 folder，没有就用单个 md。两种形式的内容规则完全一样。
- 目录里不分内容类型，类型只写在 frontmatter 的 `type` 里，避免两处不一致。
- **slug** 是 `<平台>-<平台内 id>`，规则见“内容类型”。只能用 `A-Z a-z 0-9 . _ -`，且以字母或数字开头。
- 平台内 id 里的 `/` 在 slug 中一律换成 `--`，`source.id` 保留原样。例如 arXiv 旧 id `cs/0112017` 的 slug 是 `arxiv-cs--0112017`。
- slug 在整个 `posts/` 下必须唯一（不区分大小写），网址是 `/?p=<日期>/<slug>`，例如 `/?p=2026-12-31/arxiv-1706.03762`。日期发布后不要改，否则旧链接失效。引擎判断“收录过没有”，依次查 slug、`source.aliases` 和 `source.url`。
- arXiv 的 slug 和 `source.id` 都不带版本号（`v2`）。更新解读时直接改原文件，不要新建。

## 内容类型

`type` 决定这条内容是什么，`channel` 决定它讲什么方向，两者独立，网站可以分别筛选。

| `type` | 内容 | slug 示例 | 状态 |
| --- | --- | --- | --- |
| `paper` | 论文 | `arxiv-1706.03762`、`openreview-AbC123` | 第一版支持 |
| `dataset` | 数据集 | `hf-org--name` | 预留 |
| `blog` | 博客文章 | `blog-example.com-post-name` | 预留 |
| `x` | X 帖子 | `x-<帖子数字 id>` | 预留 |

frontmatter 分三层，新增类型时只动第三层：

1. **post 本身**：`title`、`summary`、`date`、`tags` 等，所有类型相同。
2. **`source`**：原始内容的标题、作者、链接、平台，所有类型相同。卡片、搜索、去重和 RSS 只依赖前两层。
3. **与 `type` 同名的块**：该类型独有的信息，例如 `paper.venue`。预留类型的字段在上线时再定，例如数据集的规模和许可证。

**X 帖子的限制**：`posts` 分支是公开的，所以 `x` 类型只存帖子 id、链接和我们自己写的解读，不存原文、图片、作者资料或点赞数，原帖由网站用 X 官方嵌入组件显示。

同一项工作的论文和数据集写成两个 post，用 `related` 互相关联。预留类型上线前，校验会给出警告，网站不发布。

## 完整示例

```markdown
---
schema: 1
type: paper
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
source:
  platform: arxiv
  id: "1706.03762"
  url: https://arxiv.org/abs/1706.03762
  title: Attention Is All You Need
  authors: [Ashish Vaswani, Noam Shazeer]
  published: 2017-06-12
  aliases: [openreview-AbC123]    # 仅演示写法，不是真实 id
paper:
  affiliations: [Google Brain, Google Research]
  venue: NeurIPS 2017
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
| `type` | 是 | 字符串 | 内容类型，第一版为 `paper` |
| `title` | 是 | 字符串 | 卡片标题，写给人看的一句话，不是原标题。建议 20 字以内，上限 60 |
| `summary` | 是 | 字符串 | 一两句话的摘要，用于搜索、RSS 和分享。上限 200 字 |
| `date` | 是 | 日期或带时区的 ISO 8601 时间 | post 的发布时间，feed 按它倒序 |
| `source` | 是 | 对象 | 原始内容，见下表 |
| `paper` | 否 | 对象 | 论文独有的信息，见下表。只在 `type: paper` 时使用 |
| `related` | 否 | 字符串列表 | 相关 post 的 slug（网站暂未显示，相似推荐按标签和向量自动计算） |
| `channel` | 否 | 字符串 | 顶部频道，取值见下。缺省 `other` |
| `tags` | 否 | 字符串列表 | 最多 8 个，不带 `#`。**第一个是主标签**：推荐时主标签相同的 post 不会相邻，所以要具体，不要写“深度学习”这种大词 |
| `cover` | 否 | 图片路径 | 卡片封面。缺省取 `images` 第一张；都没有时网站用标题生成文字封面 |
| `images` | 否 | `{src, caption?, width?, height?}` 列表 | 详情页左侧的轮播图，最多 18 张。封面不在其中时会自动排到第一张 |
| `highlights` | 否 | 字符串列表 | 要点，最多 5 条，每条 60 字以内。没有封面图时，第一条会成为文字封面的内容 |
| `lang` | 否 | 字符串 | 正文语言，缺省 `zh-CN` |
| `placeholder` | 否 | 布尔 | `true` 表示示例或未核对的内容，网站会明显标注 |
| `draft` | 否 | 布尔 | `true` 时校验但不发布 |
| `generator` | 否 | `{name, model?}` | 解读由谁生成，会显示在页面底部 |

`source` 的字段（所有类型通用）：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `platform` | 是 | 平台，小写，与 slug 前缀一致，如 `arxiv`、`openreview`、`hf`、`blog`、`x` |
| `id` | 是 | 平台内的 id。**必须加引号**，否则 YAML 会把 `2412.01230` 读成数字并丢掉末尾的 0。没有天然 id 的（如博客）填 slug 去掉平台前缀的部分 |
| `url` | 是 | 原文主页，`http(s)`，去掉追踪参数 |
| `title` | 是 | 原标题。`x` 类型不填 |
| `authors` | 是 | 作者或发布者列表，按原顺序，至少一位。`x` 类型不填 |
| `published` | 否 | 首次公开日期 `YYYY-MM-DD` |
| `license` | 否 | 原文许可证的网址，如 `https://creativecommons.org/licenses/by/4.0/`。folder 里存有原文图片时必须填写 |
| `aliases` | 否 | 同一内容在其他平台的 slug 列表，如 `openreview-AbC123`，用于去重。不能与其他 post 的 slug 或别名重复 |

`paper` 的字段：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `venue` | 否 | 会议或期刊 |
| `affiliations` | 否 | 机构列表 |
| `pdf` / `code` / `project` | 否 | 相关链接，`http(s)` |

`channel` 取值：`llm` 大模型、`agent` 智能体、`multimodal` 多模态、`vision` 视觉、`generation` 生成、`rl` 强化学习、`robotics` 具身、`audio` 语音、`systems` 系统、`theory` 理论、`science` AI4Science、`other` 其他。

不认识的字段会被忽略，所以引擎可以附带自己的字段。

## 正文

- CommonMark，加上 GFM 表格和删除线。标题从 `##` 开始，页面标题由 `title` 生成。
- 公式：行内 `$...$`，独立成行 `$$...$$`，由 KaTeX 渲染。
- 代码块请标语言。
- **不支持原始 HTML**，会按文字显示。解读由模型根据外部内容生成，这样可以防止注入。
- 独占一段的图片会渲染成带图注的插图，图注取 alt 文本：`![图注](figs/method.png)`。
- 正文可以为空，网站会显示“解读待补充”和论文基本信息，用于核查没有通过的论文。
- 推荐结构（不强制）：一句话讲清楚 → 为什么重要 → 怎么做的 → 结果 → 局限。

## 图片与资源

- `cover`、`images[].src` 和正文图片都接受两种写法：相对于 `index.md` 的本地路径，或 `https://` 远程图片。folder 里可以混用，单个 md 只能用远程图片。
- 相对路径不要求文件一定在 git 里。图片放到对象存储时，md 里的写法不变，网站按 `<图片地址>/<YYYY-MM-DD>/<slug>/<相对路径>` 读取，图片地址由部署配置决定。这时网站读不到尺寸，请在 `images` 里写上 `width` 和 `height`。
- 本地路径不能以 `/` 开头，不能用 `..` 跳出 folder。
- **原文图片**：许可证允许再分发时才能存进 folder，并填写 `source.license`；不允许或不清楚时不要复制。自己画的图不受此限。
- 远程图片可能失效或被对方禁止外链，加载失败时网站改用文字封面或隐藏该图。能不能直接引用 arXiv 的图还没有测试。
- 支持 `png jpg jpeg webp gif avif svg`。单个文件不超过 5 MB，建议长边不超过 2000px。
- 封面在卡片里的宽高比会限制在 3:4 到 4:3 之间，超出部分裁掉；竖图最像小红书。

## 推荐数据

`signals/YYYY-MM/DD.json` 保存排序用的数据，与解读分开，这样更新热度不会改动 md。整个文件或任何一项都可以没有，缺的分数按 0.5 处理。

```json
{
  "model": "qwen3-embedding-0.6b-128",
  "items": {
    "arxiv-1706.03762": { "quality": 0.82, "heat": 0.4, "vector": "<base64>" }
  }
}
```

- `quality`、`heat`：0 到 1。
- `vector`：int8 数组的 base64，向量须先归一化再乘 127。不同 `model` 的向量不能互相比较，网站只用与最新一天相同的 `model`。没有向量时按频道和标签推荐。

## 校验

在 `main` 分支的代码里：

```bash
npm ci
npm run validate -- <posts 分支的本地目录>
```

图片不在 git 里时加 `--remote-media`，跳过文件是否存在的检查。有错误时退出码为 1，并逐条列出文件和原因。网站构建时会跳过不合格的 post 并给出警告，不会因为一篇坏 post 让整站发布失败。

## 版本

增加可选字段或启用新的 `type` 不改版本号。改变已有字段的含义或新增必填字段时，`schema` 加 1，网站同时兼容旧版本。
