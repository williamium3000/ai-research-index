# Post format (schema 1)

A post is one piece of AI research plus a write-up of it. The first version covers papers only (`type: paper`). Datasets, blogs and popular X posts come later, and the format already has room for them. Whoever writes posts (the engine or a person) and whatever renders them (the site) meet only through this document.

Every post is written in English and can also have translations; see "Languages".

## Where posts live

All posts are on the **`posts` branch** of `ai-research-index`. It shares no history with `main`, which holds the site code.

```
posts/
  arxiv-2412.01234/               # one folder per post; its name is the slug, the post's unique id
    index.md                      #   English, required
    index.zh.md                   #   Chinese translation, optional
    cover.png                     #   assets can have any name and sit in subfolders
    figs/method.png
  arxiv-2412.05678/               # a post without images is still a folder
    index.md
    index.zh.md
signals/
  2026-12/31.json                 # optional: ranking data computed that day, see "Ranking data"
```

- Every post is a folder, with or without images, directly under `posts/`. A loose md file is an error.
- Paths and addresses hold no dates. Dates are only in the frontmatter, so a date that changes can never create a second copy.
- Folders do not say what type a post is. That is only in the `type` field, so the two can never disagree.
- The **slug** is the post's unique id: `<platform>-<id on that platform>`; see "Content types". Allowed characters are `A-Z a-z 0-9 . _ -`, starting with a letter or digit.
- A `/` in the id becomes `--` in the slug, while `source.id` keeps the original. The old arXiv id `cs/0112017` has the slug `arxiv-cs--0112017`.
- Slugs are unique across `posts/`, ignoring case. The address is `/?p=<slug>`, for example `/?p=arxiv-1706.03762`. An alias in the address opens the same post. To check whether something is already indexed, look at slugs, then `source.aliases`, then `source.url`.
- **A paper that is on arXiv always uses its arXiv id**, wherever else it appears. Its OpenReview, DOI and other ids go in `source.aliases`.
- If a paper reaches arXiv after it was indexed under another id, rename the folder to the arXiv id and add the old id to `source.aliases`. Old links keep working.
- arXiv slugs and `source.id` have no version (`v2`). For a new version, edit the same folder and set `source.version` and `source.updated`. Leave `source.published` alone, so the paper does not return to the feed as new.

## Languages

The English file, `index.md`, is required and holds all the metadata. A translation sits next to it with the language before `.md`: `index.zh.md`. Supported translations: `zh`.

A translation's frontmatter holds only text and images. Any other field is an error, so facts such as dates and links exist once:

| Field | Required | Notes |
| --- | --- | --- |
| `title`, `summary` | Yes | Translated |
| `highlights` | No | Translated |
| `tags` | No | Same number and order as the English tags. Ranking always uses the English ones |
| `cover`, `images` | No | Only when the images contain text. Replaces the English list, for example with `cover.zh.png` |

Missing optional fields fall back to English. The body is required. Readers who choose a language a post does not have see the English version with a note. A broken translation is reported and dropped, and the English post is still published.

Apart from translation files, everything on both branches is in English.

## Content types

`type` says what a post is about and `channel` says which field it belongs to. They are independent.

| `type` | Content | Example slug | Status |
| --- | --- | --- | --- |
| `paper` | Paper | `arxiv-1706.03762`, `openreview-AbC123` | Supported |
| `dataset` | Dataset | `hf-org--name` | Reserved |
| `blog` | Blog post | `blog-example.com-post-name` | Reserved |
| `x` | X post | `x-<numeric post id>` | Reserved |

Frontmatter has three layers, and a new type only touches the third:

1. **The post**: `title`, `summary`, `date`, `tags` and so on. The same for every type.
2. **`source`**: title, authors, link and platform of the original. The same for every type. Cards, search and duplicate checks use only the first two layers.
3. **A block named after the `type`**: details only that type has, such as `paper.venue`. Fields for reserved types are defined when they launch, for example a dataset's size and licence.

**Limits on X posts**: the `posts` branch is public, so an `x` post stores only the post id, the link and our own commentary. It never stores the original text, images, author profile or like counts. The site shows the original through X's official embed.

A paper and a dataset from the same work are two posts linked with `related`. Until a reserved type launches, the validator warns and the site does not publish it.

## Full example

```markdown
---
schema: 1
type: paper
title: Drop the RNN, keep the attention
summary: The Transformer models sequences with attention alone, so training runs in parallel and translation improves.
date: 2026-12-31T09:00:00+08:00
channel: llm
tags: [Transformer, Attention, Machine translation]
cover: cover.png
images:
  - src: figs/architecture.png
    caption: "Overview: encoder on the left, decoder on the right"
  - src: figs/attention.png
highlights:
  - No recurrence and no convolution
  - 28.4 BLEU on WMT14 English to German
source:
  platform: arxiv
  id: "1706.03762"
  url: https://arxiv.org/abs/1706.03762
  title: Attention Is All You Need
  authors: [Ashish Vaswani, Noam Shazeer]
  published: 2017-06-12
  updated: 2023-08-02
  version: 7
  aliases: [openreview-AbC123]    # shows the syntax only, not a real id
paper:
  affiliations: [Google Brain, Google Research]
  venue: NeurIPS 2017
  pdf: https://arxiv.org/pdf/1706.03762
  code: https://github.com/tensorflow/tensor2tensor
generator:
  name: pie
  model: claude-opus-5-6
---

## In one sentence

The body starts here.
```

## Frontmatter fields

| Field | Required | Type | Notes |
| --- | --- | --- | --- |
| `schema` | Yes | Integer | Always `1` for now |
| `type` | Yes | String | Content type; `paper` in the first version |
| `title` | Yes | String | Card title: one sentence for readers, not the original title. Aim for under 60 characters; the limit is 120 |
| `summary` | Yes | String | One or two sentences, used by search. Up to 400 characters |
| `date` | Yes | Date, or ISO 8601 time with a time zone | When the post was indexed. Shown at the end of the post; time filters use `source.published` |
| `source` | Yes | Mapping | The original; see below |
| `paper` | No | Mapping | Paper-only details; see below. Use only with `type: paper` |
| `related` | No | List of strings | Slugs of related posts. Not shown yet; similar papers are computed from tags and vectors |
| `channel` | No | String | One of the values below. Defaults to `other` |
| `tags` | No | List of strings | At most 8, without `#`. **The first is the main tag**: the feed keeps posts with the same main tag apart, so make it specific and avoid broad words such as "Deep learning" |
| `cover` | No | Image path | Card cover. Defaults to the first of `images`; with neither, the site makes a text cover |
| `images` | No | List of `{src, caption?, from?, license?, width?, height?}` | Gallery in the detail view, at most 18. `from` is the page the image was taken from and `license` its licence address; both are linked under the image. The cover is added in front if it is not listed |
| `highlights` | No | List of strings | At most 5, each up to 120 characters. The first becomes the text cover when there is no image, so keep it short |
| `placeholder` | No | Boolean | `true` marks sample or unchecked content, which the site labels clearly |
| `draft` | No | Boolean | `true` means validated but not published |
| `generator` | No | `{name, model?}` | What wrote the post; shown at the end of it |

`source` fields, shared by every type:

| Field | Required | Notes |
| --- | --- | --- |
| `platform` | Yes | Lower case and equal to the slug prefix, such as `arxiv`, `openreview`, `hf`, `blog` or `x` |
| `id` | Yes | Id on that platform. **Must be quoted**, or YAML reads `2412.01230` as a number and drops the final 0. Where there is no natural id, as with blogs, use the slug without its platform prefix |
| `url` | Yes | Main page of the original, `http(s)`, without tracking parameters |
| `title` | Yes | Original title. Leave out for `x` |
| `authors` | Yes | Authors or publishers in order, at least one. Leave out for `x` |
| `published` | Recommended | Date the first version was made public, `YYYY-MM-DD`. The today, this week and this month filters and freshness go by it. Without it the validator warns and `date` is used |
| `updated` | No | Date of the latest version, `YYYY-MM-DD` |
| `version` | No | Latest version as an integer, such as `7` for arXiv `v7` |
| `license` | No | Address of the original's licence, such as `https://creativecommons.org/licenses/by/4.0/`. Required when the folder stores images copied from it |
| `aliases` | No | Slugs of the same work on other platforms, such as `openreview-AbC123`, or its earlier slug. Used for duplicate checks and links. Must not clash with another post's slug or alias |

`paper` fields:

| Field | Required | Notes |
| --- | --- | --- |
| `venue` | No | Conference or journal |
| `affiliations` | No | List of institutions |
| `pdf` / `code` / `project` | No | Related links, `http(s)` |

`channel` values: `llm`, `agent`, `multimodal`, `vision`, `generation`, `rl`, `robotics`, `audio`, `systems`, `theory`, `science`, `other`.

Unknown fields are ignored, so the engine can add its own.

## Body

- CommonMark plus GFM tables and strikethrough. Headings start at `##`, because the page title comes from `title`.
- Maths: `$...$` inline and `$$...$$` on its own lines, rendered by KaTeX.
- Give code blocks a language.
- **Raw HTML is not supported** and is shown as text. Write-ups are generated from outside content, and this prevents injection.
- An image alone in a paragraph becomes a figure captioned with its alt text: `![Caption](figs/method.png)`.
- The body may be empty. The site then shows the paper's details and says the write-up is not ready, which suits papers that failed checking.
- Suggested structure: In one sentence, Why it matters, How it works, Results, Limits.

## Images and assets

- **Use the original's own images**: figures, tables or page screenshots from the paper or blog. Do not draw illustrations. If no original image can be used, leave images out and the site makes a text cover.
- `cover`, `images[].src` and body images accept a local path relative to `index.md` or an `https://` address. A post can mix both.
- A relative path does not have to exist in git. When images are in object storage the md stays the same, and the site reads `<image address>/<slug>/<relative path>`. The image address is set at deployment. The site cannot measure those images, so give `width` and `height` in `images`.
- Local paths must not start with `/` or leave the folder with `..`.
- **Licence**: store an image only when its licence allows redistribution, and fill in `source.license`. If it does not, or it is unclear, do not copy it: use the image's `https://` address on the original site as `src`, with `from` and `license`. A screenshot has the same licence as the page it shows.
- The authors' official code repository sometimes carries the same figure under an open licence. An image taken from there needs `from` and `license` on its `images` item, and the licence text saved in the post folder as `LICENSE.figures.txt` when the licence asks for its notice to be kept, as MIT and BSD do.
- Remote images can disappear or refuse to load on other sites. The site then falls back to a text cover or hides the image. arXiv figures come from `https://arxiv.org/html/<id>v<n>/...`; use an address read from that page, never a guessed one.
- Supported formats: `png jpg jpeg webp gif avif svg`. Each file can be up to 5 MB; keep the long side under 2000px.
- On cards, tall covers are cropped to 4:3. Wide covers are shown whole on white, in a box up to twice as wide as it is tall. Prefer the least wide of the main figures as the cover.

## Ranking data

`signals/YYYY-MM/DD.json` holds the data used for ranking, in one file per day it was computed. An entry can be for any post. When several files have the same post, the newest value of each field wins, so a file only needs what changed. It is separate from the write-ups, so updating heat never touches an md. The file and every entry in it are optional, and missing scores count as 0.5.

```json
{
  "model": "qwen3-embedding-0.6b-128",
  "items": {
    "arxiv-1706.03762": { "quality": 0.82, "heat": 0.4, "vector": "<base64>" }
  }
}
```

- `quality` and `heat` run from 0 to 1.
- `vector` is a base64 int8 array: normalise the vector, then multiply by 127. Vectors from different models cannot be compared, so the site uses only those whose `model` matches the newest file that has one. Without vectors, recommendations use channels and tags.

## Validation

From a checkout of `main`:

```bash
npm ci
npm run validate -- <local directory of the posts branch>
```

Add `--remote-media` when images are not in git, to skip the check that files exist. The exit code is 1 when there are errors, and each one is listed with its file and reason. The site build skips invalid posts with a warning, so one bad post never blocks publishing.

## Versions

New optional fields and newly supported types do not change the version. Changing what a field means, or adding a required one, raises `schema` by 1, and the site keeps supporting the older version.
