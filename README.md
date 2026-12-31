# AI Research Index：post 数据库

这个分支只存数据，网站代码在 [`main`](../../tree/main) 分支。格式见 [post-format.md](../../blob/main/docs/post-format.md)。

- `posts/YYYY-MM/DD/<slug>/index.md` 或 `posts/YYYY-MM/DD/<slug>.md`：一篇解读
- `signals/YYYY-MM/DD.json`：可选的推荐数据

带有 `placeholder: true` 的是测试网站用的示例，未经核对。

## 新增 post

提交到这个分支后，会自动校验并重新发布网站。本地校验：在 `main` 分支的代码目录里运行 `npm run validate -- <这个分支的目录>`。
