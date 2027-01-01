# AI Research Index: post database

This branch holds the posts and the rules they follow. The site code is on the [`main`](../../tree/main) branch.

- `posts/<id>/`: one folder per post, named by its unique id, such as `arxiv-1706.03762`
  - `index.md`: the write-up in English
  - `index.zh.md`: its Chinese translation
  - images and videos, if any
- `signals/YYYY-MM/DD.json`: optional ranking data
- [`format/`](format/post-format.md): the post format, the validator and its tests

Posts with `placeholder: true` are samples for testing the site and have not been checked against the papers.

## Adding posts

Every push to this branch is validated and then republishes the site. To validate locally, run `node format/validate.mjs`.
