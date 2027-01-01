# AI Research Index

An index of AI papers. Every paper gets a plain-language write-up, browsed in a Xiaohongshu-style masonry feed and ranked by what the reader cares about. Datasets, blogs and popular X posts will follow.

Recommendations run entirely in the browser. Likes, saves and interests stay on the reader's own device.

## Repository layout

| Branch | Contents |
| --- | --- |
| `main` | Site code (React + Vite) |
| `posts` | The post database: one folder per write-up, plus the post format and its validator |
| `index` | Every new AI paper, written up or not, one file per day |

See [post-format.md](https://github.com/williamium3000/ai-research-index/blob/posts/format/post-format.md) for how to write a post. The site has an English and a Chinese version. Chinese appears only in translations: `src/locales/zh.json` for the interface and `*.zh.md` files for posts. Everything else is in English.

## Run locally

Requires Node 22.18 or later.

```bash
npm ci
npm run posts     # check out the posts and index branches into .posts/ and .index/
npm run dev
```

Other commands: `npm test`, `npm run build`, `node .posts/format/validate.mjs .posts`.

## How it works

`scripts/build-index.mjs` turns the `posts` branch into JSON, using the validator in that branch's `format/` folder. The site reads it in three steps:

1. **Ranking data** (`data/rank/<shard>.json`): loaded first, and used to rank every paper in the chosen time range.
2. **Cards** (`data/cards/<shard>.json`): loaded as the reader scrolls.
3. **Bodies** (`content/<slug>.json`, or `<slug>.zh.json` in Chinese): loaded when a post is opened.

A shard is the day papers were first made public, or a month for older papers. Time filters go by that date, not by when a paper was indexed. The "All" range loads the ranking data of every shard.

The feed shows only papers with a write-up. Search also covers the `index` branch: it loads titles and authors by day (`data/papers/<day>.json`), newest month first, and an abstract (`data/abstracts/<day>/<n>.json`) when a result is opened. A paper that has a post is left out of these files, so search shows the post instead.

The recommender is in [`src/rec.ts`](src/rec.ts):

- **Score**: interest 45%, quality 20%, freshness 20%, heat 15%. Interest comes from the topics a reader picks, plus opens, long reads, likes, saves and "Not for me", with a 30-day half-life.
- **Arrange**: papers with the same main tag are never adjacent when there is an alternative, and about 10% of slots go to topics outside the reader's interests.
- **Nothing is dropped**: every paper in the range appears, with opened ones last.

## Deployment

A push to `main` or `posts` republishes the site to GitHub Pages. A push to `index` does not; a build every six hours picks up its new papers. Before the first deploy, set Source to **GitHub Actions** in Settings → Pages.

GitHub Pages sites are limited to 1 GB. Every build reports the total and warns from 500 MB. As content grows, images, videos and bodies can move to object storage. Set these under Settings → Secrets and variables → Actions → Variables:

| Variable | Effect |
| --- | --- |
| `MEDIA_BASE` | Image and video address. The site reads `<MEDIA_BASE>/<slug>/<relative path>`, and these files are no longer bundled |
| `CONTENT_BASE` | Body address. The site reads `<CONTENT_BASE>/<slug>.json` and `<slug>.zh.json`. Generate the files to upload with `EMIT_CONTENT=1 INDEX_OUT=<directory> npm run index` |

Both must be `https` addresses that allow cross-origin reads. When unset, everything is published with the site.

## License

The code is MIT licensed. Papers and their figures belong to their authors; stored figures link to their own licence.
