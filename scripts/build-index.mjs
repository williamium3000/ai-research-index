// 把 posts 分支转换成网站读取的 JSON：
//   data/manifest.json           有哪些天、每天几篇
//   data/rank/<day>.json         排序数据，体积小，先加载
//   data/cards/<day>.json        卡片信息
//   content/<day>/<slug>.json    解读正文，点开时才加载
//   content/<day>/<slug>/...     本地图片
// 环境变量：POSTS_DIR、CONTENT_BASE、MEDIA_BASE（见 README）
import fs from 'node:fs';
import path from 'node:path';
import { imageSize } from 'image-size';
import { bodyImages, isRemote, loadPosts, loadSignals, printProblems } from './lib/posts.mjs';

const root = process.env.POSTS_DIR || '.posts';
const out = process.env.INDEX_OUT || 'public';
const contentBase = process.env.CONTENT_BASE || '';
const mediaBase = process.env.MEDIA_BASE || '';
const PAGES_WARN = 800 * 1024 * 1024;

for (const [k, v] of Object.entries({ CONTENT_BASE: contentBase, MEDIA_BASE: mediaBase }))
  if (v && !/^https:\/\//.test(v)) throw new Error(`${k} 必须是 https 地址`);

const { posts, problems } = loadPosts(root, { remoteMedia: Boolean(mediaBase) });
fs.rmSync(path.join(out, 'data'), { recursive: true, force: true });
fs.rmSync(path.join(out, 'content'), { recursive: true, force: true });

let bytes = 0;
function write(rel, value) {
  const file = path.join(out, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const text = JSON.stringify(value);
  bytes += Buffer.byteLength(text);
  fs.writeFileSync(file, text);
}

function sizeOf(p, src) {
  if (!p.dir || isRemote(src) || mediaBase) return {};
  try {
    const { width, height, orientation } = imageSize(fs.readFileSync(path.join(p.dir, src)));
    return orientation >= 5 ? { width: height, height: width } : { width, height };
  } catch {
    return {};
  }
}

function gallery(d, p) {
  const images = (d.images ?? []).map((im) => ({ ...sizeOf(p, im.src), ...im }));
  if (d.cover && !images.some((im) => im.src === d.cover)) images.unshift({ src: d.cover, ...sizeOf(p, d.cover) });
  return images;
}

const byDay = new Map();
for (const p of posts) {
  if (p.data.draft) continue;
  if (!byDay.has(p.day)) byDay.set(p.day, []);
  byDay.get(p.day).push(p);
}
const days = [...byDay.keys()].sort().reverse();
const signals = new Map(days.map((day) => [day, loadSignals(root, day)]));
const vectorModel = days.map((d) => signals.get(d).model).find(Boolean) ?? null;

for (const day of days) {
  const sig = signals.get(day);
  problems.push(...sig.problems);
  const list = byDay.get(day).sort((a, b) => Date.parse(b.data.date) - Date.parse(a.data.date) || a.slug.localeCompare(b.slug));
  const tags = [];
  const tagIndex = new Map();
  const tagId = (t) => {
    if (!tagIndex.has(t)) tagIndex.set(t, tags.push(t) - 1);
    return tagIndex.get(t);
  };
  const rank = [];
  const cards = [];
  for (const p of list) {
    const d = p.data;
    const s = d.source;
    const it = sig.items[p.slug] ?? {};
    const images = gallery(d, p);
    const cover = images.find((im) => im.src === d.cover) ?? images[0];
    const channel = d.channel ?? 'other';
    const row = [p.slug, d.type, channel, (d.tags ?? []).map(tagId), it.quality ?? 0.5, it.heat ?? 0.5, Math.floor(Date.parse(d.date) / 60000)];
    if (it.vector && sig.model === vectorModel) row.push(it.vector);
    rank.push(row);
    cards.push({
      slug: p.slug,
      title: d.title,
      summary: d.summary,
      text: d.highlights?.[0],
      cover: cover && { src: cover.src, width: cover.width, height: cover.height },
      source: s.title,
      authors: s.authors.slice(0, 3),
      more: Math.max(0, s.authors.length - 3) || undefined,
      platform: s.platform,
      venue: d.paper?.venue ?? undefined,
      placeholder: d.placeholder || undefined,
    });
    if (!contentBase || process.env.EMIT_CONTENT) {
      const { schema, cover: _c, draft, ...meta } = d;
      write(`content/${day}/${p.slug}.json`, { ...meta, images, body: p.body });
    }
    if (p.dir && !mediaBase) {
      const used = new Set([d.cover, ...images.map((i) => i.src), ...bodyImages(p.body)].filter((x) => x && !isRemote(x)).map((x) => path.posix.normalize(x)));
      for (const src of used) {
        const to = path.join(out, 'content', day, p.slug, src);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(path.join(p.dir, src), to);
        bytes += fs.statSync(to).size;
      }
    }
  }
  write(`data/rank/${day}.json`, { tags, items: rank });
  write(`data/cards/${day}.json`, cards);
}
write('data/manifest.json', {
  days: days.map((d) => [d, byDay.get(d).length]),
  contentBase,
  mediaBase,
});

if (bytes > PAGES_WARN)
  problems.push({ file: out, level: 'warning', message: `数据已有 ${(bytes / 1e6).toFixed(0)} MB，接近 GitHub Pages 的 1 GB 上限，请设置 CONTENT_BASE 和 MEDIA_BASE` });
printProblems(problems);
console.log(`已生成 ${days.length} 天、${[...byDay.values()].reduce((n, l) => n + l.length, 0)} 篇，共 ${(bytes / 1024).toFixed(0)} KB`);
