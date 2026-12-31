# AI Research Index: post database

This branch holds only data. The site code is on the [`main`](../../tree/main) branch, and the format is described in [post-format.md](../../blob/main/docs/post-format.md).

- `posts/YYYY-MM/DD/<slug>/`: one folder per post. The slug, such as `arxiv-1706.03762`, is its unique id
  - `index.md`: the write-up in English
  - `index.zh.md`: its Chinese translation
  - images, if any
- `signals/YYYY-MM/DD.json`: optional ranking data

Posts with `placeholder: true` are samples for testing the site and have not been checked against the papers.

## Adding posts

Every push to this branch is validated and then republishes the site. To validate locally, run `npm run validate -- <directory of this branch>` from a checkout of `main`.
