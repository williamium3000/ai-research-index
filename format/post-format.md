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
- The **slug** is the post's unique id; see "Ids".
- Slugs are unique across `posts/`, ignoring case. The address is `/?p=<slug>`, for example `/?p=arxiv-1706.03762`. An alias in the address opens the same post.
- arXiv slugs and `source.id` have no version (`v2`). For a new version, see "Adding and updating".

## Ids

A post's id is `<platform>-<id on that platform>`. It is the folder name, and `source.platform` and `source.id` hold the two parts. Use the first platform in the row that the original is on:

| Content | Platforms, in order | `source.id` | Folder name |
| --- | --- | --- | --- |
| Paper | `arxiv` | `1706.03762`, `cs/0112017` | `arxiv-1706.03762`, `arxiv-cs--0112017` |
| | `openreview` | Forum id | `openreview-AbC123` |
| | `doi` | DOI in lower case | `doi-10.1000--xyz123` |
| | `web` | See "Web ids" | `web-example.com-post-name-b00555f0` |
| Dataset or benchmark | `hf` | `org/name` | `hf-org--name` |
| | `github` | `owner/repo` in lower case | `github-owner--repo` |
| | `web` | See "Web ids" | |
| Blog post and anything else | `web` | See "Web ids" | |
| X post | `x` | Numeric post id | `x-1234567890` |

- **A paper that is on arXiv always uses its arXiv id**, wherever else it appears. A DOI that starts with `10.48550/arxiv.` is an arXiv id.
- Ids on other platforms go in `source.aliases`, written like folder names.
- If a better platform appears later, such as arXiv for a paper indexed under OpenReview, rename the folder and add the old id to `source.aliases`. Old links keep working.
- In a folder name, `/` becomes `--`. Any other character outside `A-Z a-z 0-9 . _ -` becomes `_` and two lower-case hex digits for each of its UTF-8 bytes, so `(` becomes `_28`.
- Old arXiv ids have no subject class: `math/0309136`, not `math.GT/0309136`.

### Web ids

`source.id` is `<domain>-<short title>-<hash>`. It depends only on the address, so the same page always gets the same id, even if its title is edited. `source.url` is the page's own canonical address when it declares one on the same domain, otherwise the address after redirects.

**Clean the address**, in this order:

1. Parse it as browsers do ([WHATWG URL](https://url.spec.whatwg.org/)). This lowers the case of the host, encodes non-ASCII characters and resolves `..`.
2. Drop the scheme, user name, password, default port and fragment, and a leading `www.`.
3. In the path and query, decode escapes of `A-Z a-z 0-9 . _ ~ -` and write other escapes in upper case. In the query, `+` becomes `%20`.
4. Remove a final `/index.html`, `/index.htm` or `/index.php` from the path, then all trailing slashes. Otherwise the case of the path is kept.
5. Split the query on `&`. Drop empty parts and these parameters, ignoring case: `utm_*`, `fbclid`, `gclid`, `dclid`, `gbraid`, `wbraid`, `msclkid`, `yclid`, `igshid`, `mc_cid`, `mc_eid`, `_hsenc`, `_hsmi`, `ref`, `ref_src`. Sort the rest by byte order and join them with `&`.
6. The result is host, then path, then `?` and the query if any is left: `example.com/blog/Post-Name?id=3`.

**Build the id:**

- **Domain**: the host from the cleaned address. Characters outside `a-z 0-9 . -` become `-`.
- **Short title**: the last segment of the cleaned path, without a final `.html`, `.htm`, `.php`, `.asp`, `.aspx`, `.md` or `.pdf`. Lower its case, turn escapes and every run of characters outside `a-z 0-9` into one `-`, trim `-` from both ends, and keep the first 40 characters, without a trailing `-`. If nothing is left, use `page`.
- **Hash**: the first 8 hex digits of the SHA-256 of the cleaned address in UTF-8.

`node format/ids.mjs --url <address>` prints the folder name for an address. Other implementations must pass the cases in [`id-examples.json`](id-examples.json).

### ids.json

`ids.json` maps every id and alias, in lower case, to the folder that holds the post:

```json
{
  "arxiv-1706.03762": "arxiv-1706.03762",
  "openreview-abc123": "arxiv-1706.03762"
}
```

It is generated from all folders, including drafts, reserved types and posts with errors, and is never edited by hand. Get it in either of two ways:

- From the site, as of the last deploy: `https://williamium3000.github.io/ai-research-index/data/ids.json`
- From a checkout of the `posts` branch, always current: `node format/ids.mjs > ids.json`

## Adding and updating

Posts are updated with an ordinary git push to the `posts` branch, one post or many at a time. Every push is validated and republishes the site.

**Check for duplicates** before adding a post. Work out every id the original has, lower their case and go through these steps in order:

1. **An id is in `ids.json`**: it is the same work. Update that folder, and add any new ids to its `source.aliases`.
2. **No id is there, but title and authors match an existing post**: it is another version of the same work. Update that post and add the new id as an alias, or rename the folder when the new id is on a better platform.
3. **The title is similar but the authors are not, or it is unclear for another reason**: do not publish. Hold it for a person to decide.
4. **Nothing matches**: create a folder.

**When the original has a new version**, such as arXiv `v2`:

- Edit the same folder. Set `source.version` and `source.updated`, and leave `date` alone, so the post does not return to the feed as new.
- Redo the write-up only when the abstract or the conclusions clearly changed. Otherwise change only the version fields.

**Never overwrite a person's edits automatically.** When a person has edited a post since the engine last wrote it, the engine leaves the post alone and reports it. `git log -- posts/<id>` shows who changed it.

## Languages

The English file, `index.md`, is required and holds all the metadata. A translation sits next to it with the language before `.md`: `index.zh.md`. Supported translations: `zh`.

A translation's frontmatter holds only text, images and videos. Any other field is an error, so facts such as dates and links exist once:

| Field | Required | Notes |
| --- | --- | --- |
| `title`, `tldr` | Yes | Translated |
| `abstract` | No | A translation of the original's abstract |
| `tags` | No | Same number and order as the English tags. Ranking always uses the English ones |
| `cover`, `images` | No | Only when the images contain text. Replaces the English list, for example with `cover.zh.png` |
| `videos` | No | Videos in the translation's language. Replaces the English list |

Missing optional fields fall back to English. The body is required. Readers who choose a language a post does not have see the English version with a note. A broken translation is reported and dropped, and the English post is still published.

Apart from translation files, everything on both branches is in English.

## Content types

`type` says what a post is about and `area` says which research area it belongs to. They are independent.

| `type` | Content | Example slug | Status |
| --- | --- | --- | --- |
| `paper` | Paper | `arxiv-1706.03762`, `openreview-AbC123` | Supported |
| `dataset` | Dataset or benchmark | `hf-org--name` | Reserved |
| `blog` | Blog post | `web-example.com-post-name-b00555f0` | Reserved |
| `x` | X post | `x-<numeric post id>` | Reserved |

Frontmatter has three layers, and a new type only touches the third:

1. **The post**: `title`, `tldr`, `date`, `tags` and so on. The same for every type.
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
tldr: The Transformer models sequences with attention alone, so training runs in parallel and translation improves.
abstract: |
  The abstract of the original, word for word.
date: 2017-06-12
area: llm
tags: [Transformer, Attention, Machine translation]
cover: cover.png
images:
  - src: cover.png
    from: https://arxiv.org/pdf/1706.03762
    license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
  - src: figs/architecture.png
    from: https://arxiv.org/pdf/1706.03762
    license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
    caption: "Overview: encoder on the left, decoder on the right"
  - src: figs/attention.png
    from: https://arxiv.org/pdf/1706.03762
    license: http://arxiv.org/licenses/nonexclusive-distrib/1.0/
source:
  platform: arxiv
  id: "1706.03762"
  url: https://arxiv.org/abs/1706.03762
  title: Attention Is All You Need
  authors: [Ashish Vaswani, Noam Shazeer]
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
| `tldr` | Yes | String | The work in one or two sentences, in our own words. Shown at the top of the post and on the text cover, and used by search. Up to 400 characters; under 160 fits the cover |
| `abstract` | No | String | The original's own abstract, word for word, never rewritten. Only `$...$` maths is rendered. Leave it out when the original has none. Shown folded in the post, not loaded in the feed |
| `date` | Yes | `YYYY-MM-DD` | The day the first version of the original was made public. The today, this week and this month filters and freshness go by it. The day a post was indexed is not stored; git history has it |
| `source` | Yes | Mapping | The original; see below |
| `paper` | No | Mapping | Paper-only details; see below. Use only with `type: paper` |
| `related` | No | List of strings | Slugs of related posts. Not shown yet; similar papers are computed from tags and vectors |
| `area` | No | String | One of the values below. Defaults to `other` |
| `tags` | No | List of strings | At most 8, without `#`. **The first is the main tag**: the feed keeps posts with the same main tag apart, so make it specific and avoid broad words such as "Deep learning" |
| `cover` | No | Image path | Card cover. Defaults to the first of `images`; with neither, the site makes a text cover |
| `images` | No | List of `{src, from, caption?, license?, width?, height?}` | Gallery in the detail view, at most 18. `from` is the page or PDF the image was taken from and `license` its licence address; both are linked under the image. The cover is added in front if it is not listed |
| `videos` | No | List of videos | Explainer videos, at most 3; see "Videos" |
| `placeholder` | No | Boolean | `true` marks sample or unchecked content, which the site labels clearly |
| `draft` | No | Boolean | `true` means validated but not published |
| `generator` | No | `{name, model?}` | What wrote the post; shown at the end of it |

`source` fields, shared by every type:

| Field | Required | Notes |
| --- | --- | --- |
| `platform` | Yes | `arxiv`, `openreview`, `doi`, `hf`, `github`, `x` or `web`; see "Ids" |
| `id` | Yes | Id on that platform. **Must be quoted**, or YAML reads `2412.01230` as a number and drops the final 0. For `web`, see "Web ids" |
| `url` | Yes | Main page of the original, `http(s)`, without tracking parameters |
| `title` | Yes | Original title. Leave out for `x` |
| `authors` | Yes | Authors or publishers in order, at least one. Leave out for `x` |
| `updated` | No | Date of the latest version, `YYYY-MM-DD` |
| `version` | No | Latest version as an integer, such as `7` for arXiv `v7` |
| `license` | No | Address of the original's licence, such as `https://creativecommons.org/licenses/by/4.0/`. |
| `aliases` | No | Slugs of the same work on other platforms, such as `openreview-AbC123`, or its earlier slug. Used for duplicate checks and links. Must not clash with another post's slug or alias |

`paper` fields:

| Field | Required | Notes |
| --- | --- | --- |
| `venue` | No | Conference or journal |
| `affiliations` | No | List of institutions |
| `pdf` / `code` / `project` | No | Related links, `http(s)` |

`area` values: `llm`, `agent`, `multimodal`, `vision`, `generation`, `rl`, `robotics`, `audio`, `systems`, `theory`, `science`, `other`.

Unknown fields are ignored, so the engine can add its own.

## Body

- CommonMark plus GFM tables and strikethrough. Headings start at `##`, because the page title comes from `title`.
- Maths: `$...$` inline and `$$...$$` on its own lines, rendered by KaTeX.
- Give code blocks a language.
- **Raw HTML is not supported** and is shown as text. Write-ups are generated from outside content, and this prevents injection.
- An image alone in a paragraph becomes a figure captioned with its alt text: `![Caption](figs/method.png)`.
- The body may be empty. The site then shows the paper's details and says the write-up is not ready, which suits papers that failed checking.
- There are no required sections. Whoever writes the post decides the structure.

## Images and assets

- **Use the original's own images**: figures and tables taken from the paper or blog, or screenshots of its PDF or page. Do not draw illustrations. Until there is an original image, leave images out and the site makes a text cover.
- **Save every image as our own file.** `cover`, `images[].src` and body images are paths relative to `index.md`. A link to an image on another site, such as arXiv, is an error.
- A relative path does not have to exist in git. When images are in object storage the md stays the same, and the site reads `<image address>/<slug>/<relative path>`. The image address is set at deployment. The site cannot measure those images, so give `width` and `height` in `images`.
- Local paths must not start with `/` or leave the folder with `..`.
- **Record the source and licence of every image**: `from` is the page or PDF it was taken from, and `license` its licence address when known. List the cover in `images` too, so it has both. A screenshot has the same licence as the page it shows.
- The authors' official code repository sometimes carries the same figure under an open licence. When that licence asks for its notice to be kept, as MIT and BSD do, save the licence text in the post folder as `LICENSE.figures.txt`.
- Supported formats: `png jpg jpeg webp gif avif svg`. Each file can be up to 5 MB.
- Recommended: WebP, with the long side under 2000px, and about 5 images per post, such as the method figure and the main result tables.
- On cards, tall covers are cropped to 4:3. Wide covers are shown whole on white, in a box up to twice as wide as it is tall. Prefer the least wide of the main figures as the cover.

## Videos

Explainer videos, published by the authors or made by us. They play in the gallery, before the images, and the card shows a play mark. Nothing loads until the reader presses play.

```yaml
videos:
  - src: talk.mp4
    cover: talk-cover.webp
    by: author
    lang: en
    caption: The authors explain the method in five minutes
    from: https://example.com/original-video
    license: https://creativecommons.org/licenses/by/4.0/
```

| Field | Required | Notes |
| --- | --- | --- |
| `src` | Yes | Path of the MP4, relative to `index.md` |
| `cover` | Yes | Path of an image to show before playing, under the same rules as other images. It is also the card cover when the post has no image |
| `by` | Yes | `author` when the authors published it, `us` when we made it |
| `from` | For `author` | Address the authors published it at |
| `license` | No | Its licence address when known |
| `lang` | No | Spoken language, such as `en` or `zh` |
| `caption` | No | One line shown under the video |

- **Save every video as our own file**, in the post folder. Links to videos on other sites and embedded players are errors.
- MP4 with H.264 video and AAC audio, at most 720p and **50 MB**. GitHub rejects files over 100 MB.
- The index must come first in the file, so playback starts before the download ends. This command meets every rule except the size, which depends on the length:

  ```bash
  ffmpeg -i input.mov -vf "scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)'" -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart talk.mp4
  ```

- Replacing or deleting a video does not shrink the repository, because git keeps the old file. Encode it right before the first push.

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
- `vector` is a base64 int8 array: normalise the vector, then multiply by 127. Vectors from different models cannot be compared, so the site uses only those whose `model` matches the newest file that has one. Without vectors, recommendations use areas and tags.

## Validation

Run this in a checkout of the `posts` branch before pushing. It needs Node 22 or later and nothing to install:

```bash
node format/validate.mjs
```

Add `--remote-media` when images are not in git, to skip the check that files exist. The exit code is 1 when there are errors, and each one is listed with its file and reason. The site build skips invalid posts with a warning, so one bad post never blocks publishing.

## Versions

New optional fields and newly supported types do not change the version. Changing what a field means, or adding a required one, raises `schema` by 1, and the site keeps supporting the older version.

## Copies of this folder

The `format/` folder on the `posts` branch of `ai-research-index` is the only original. It holds this document, the validator, the id rules and their tests, and runs on its own. The site reads it from there.

A tool that writes posts, such as Pie, keeps a full copy:

- Copy the whole folder and never edit the copy. Change the original, then copy it again.
- `node format/checksums.mjs` compares the copy with the original on GitHub, file by file. It exits with 1 and lists the files when they differ, so it can run in CI.
- `node --test "format/test/*.test.mjs"` runs the tests.
- From anywhere, `node <copy>/validate.mjs <checkout of the posts branch>` validates posts.

After editing the original, run `node format/checksums.mjs --write` and commit the result. The checks on the `posts` branch fail if it was forgotten.
