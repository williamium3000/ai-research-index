# AI Research Index: index

Every new AI paper, written up or not. The write-ups are on the [`posts`](../../tree/posts) branch and the site code is on [`main`](../../tree/main).

## Files

```
papers/
  2027/
    2027-01-01.jsonl     # one file per day, one paper per line
```

A file holds the papers announced that day, by arXiv's date. A paper is in the index once: later versions are not added and do not change its line. `blogs/` and `datasets/` will sit next to `papers/` and use the same layout and fields.

## A line

One JSON object in UTF-8. Shown here on several lines:

```json
{
  "id": "arxiv-2612.49494",
  "title": "From Brand Preference to Position Bias: How Marketing Claims Reshape LLM Product Recommendations",
  "authors": ["Xi Chu"],
  "date": "2027-01-01",
  "categories": ["cs.IR", "cs.AI"],
  "url": "https://arxiv.org/abs/2612.49494",
  "abstract": "A new brand starts winning recommendations after adding a marketing claim. ..."
}
```

| Field | Notes |
| --- | --- |
| `id` | The same id as in `posts`; see [Ids](https://github.com/williamium3000/ai-research-index/blob/posts/format/post-format.md#ids). An entry has a write-up when `posts` has this id, as a folder or an alias. That is not stored here |
| `title` | The original title |
| `authors` | In order |
| `date` | `YYYY-MM-DD`, the day it was first made public, as in `posts`. It is the day of the file, except for an older paper that was only now listed as AI |
| `categories` | The source's own categories, main one first. For arXiv: `cs.AI`, `cs.LG` and so on |
| `url` | Page of the original |
| `abstract` | The original's own abstract. It can contain LaTeX |

Every field is present. New fields may be added, so ignore those you do not know.

## What is covered

Papers that arXiv announces in `cs.AI`, `cs.LG`, `cs.CL`, `cs.CV`, `cs.RO`, `cs.MA`, `cs.NE`, `cs.IR`, `eess.AS` or `stat.ML`, as a main or an additional category. [arXiv metadata](https://info.arxiv.org/help/api/tou.html) is in the public domain (CC0). The index holds no PDFs, full text or images.

The files are written by `pie index add`. Running it again for the same day adds only what is missing.
