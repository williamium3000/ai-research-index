# AI Research Index

AI 论文索引：每篇论文都有中文解读，用小红书式的瀑布流浏览，按你的兴趣推荐。以后会加入数据集、博客和热门 X 帖子。

推荐算法完全在浏览器里运行，点赞、收藏和兴趣只存在读者自己的设备上。

## 仓库结构

| 分支 | 内容 |
| --- | --- |
| `main` | 网站代码（React + Vite） |
| `posts` | post 数据库，每篇解读是一个 md 或一个 folder |

post 怎么写见 [docs/post-format.md](docs/post-format.md)。

## 本地运行

需要 Node 22.18 以上。

```bash
npm ci
npm run posts     # 把 posts 分支检出到 .posts/
npm run dev
```

其他命令：`npm test`、`npm run build`、`npm run validate -- .posts`。

## 工作方式

`scripts/build-index.mjs` 把 `posts` 分支转换成 JSON，网站分三步读取：

1. **排序数据**（`data/rank/<日期>.json`）：先加载，用来给所选时间范围内的全部论文排序。
2. **卡片**（`data/cards/<日期>.json`）：滑到哪加载到哪。
3. **正文**（`content/<日期>/<slug>.json`）：点开时才加载。

推荐算法在 [`src/rec.ts`](src/rec.ts)：

- **打分**：兴趣 45%、质量 20%、新鲜度 20%、热度 15%。兴趣来自读者选的方向，以及打开、长时间阅读、点赞、收藏和“不感兴趣”，30 天减半。
- **打散**：主标签相同的论文不相邻，约 10% 的位置留给兴趣以外的内容。
- **不丢内容**：范围内每篇论文都会出现，看过的排在最后。

## 部署

推送到 `main` 或 `posts` 都会重新发布到 GitHub Pages。第一次使用前，在 Settings → Pages 里把 Source 设为 **GitHub Actions**。

GitHub Pages 的站点上限是 1 GB。内容变多后，可以把图片和正文放到对象存储，在 Settings → Secrets and variables → Actions → Variables 里设置：

| 变量 | 作用 |
| --- | --- |
| `MEDIA_BASE` | 图片地址。网站从 `<MEDIA_BASE>/<日期>/<slug>/<相对路径>` 读取，图片不再打包进网站 |
| `CONTENT_BASE` | 正文地址。网站从 `<CONTENT_BASE>/<日期>/<slug>.json` 读取。这些文件可以用 `EMIT_CONTENT=1 INDEX_OUT=<目录> npm run index` 生成后上传 |

两者都必须是 `https` 地址，并允许跨域读取。不设置时，全部内容随网站一起发布。

## 许可

代码使用 MIT 许可证。论文版权归原作者所有。
