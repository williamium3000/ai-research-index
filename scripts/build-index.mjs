// Turns the posts branch into the JSON the site reads:
//   data/manifest.json           which days exist and how many posts each has
//   data/rank/<day>.json         ranking data; small, loaded first
//   data/cards/<day>.json        card data
//   content/<day>/<slug>.json    post in English, loaded when opened
//   content/<day>/<slug>.zh.json the same post translated, when it exists
//   content/<day>/<slug>/...     local images
// Environment: POSTS_DIR, CONTENT_BASE, MEDIA_BASE (see README)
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
  if (v && !/^https:\/\//.test(v)) throw new Error(`${k} must be an https address`);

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

function cardText(d, p) {
  const images = gallery(d, p);
  const cover = images.find((im) => im.src === d.cover) ?? images[0];
  return { title: d.title, summary: d.summary, text: d.highlights?.[0], cover: cover && { src: cover.src, width: cover.width, height: cover.height } };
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
    const { schema, cover: _cover, draft, ...meta } = d;
    const versions = [['', meta, d, p.body]];
    const i18n = {};
    for (const [lang, t] of Object.entries(p.translations)) {
      // Missing fields fall back to English.
      const merged = { ...d, ...t.data, lang };
      versions.push([`.${lang}`, { ...meta, ...t.data, lang }, merged, t.body]);
      i18n[lang] = { ...cardText(merged, p), tags: merged.tags };
    }
    const channel = d.channel ?? 'other';
    const row = [p.slug, d.type, channel, (d.tags ?? []).map(tagId), it.quality ?? 0.5, it.heat ?? 0.5, Math.floor(Date.parse(d.date) / 60000)];
    if (it.vector && sig.model === vectorModel) row.push(it.vector);
    rank.push(row);
    cards.push({
      slug: p.slug,
      ...cardText(d, p),
      i18n: Object.keys(i18n).length ? i18n : undefined,
      source: s.title,
      authors: s.authors.slice(0, 3),
      more: Math.max(0, s.authors.length - 3) || undefined,
      platform: s.platform,
      venue: d.paper?.venue ?? undefined,
      placeholder: d.placeholder || undefined,
    });
    if (!contentBase || process.env.EMIT_CONTENT) {
      for (const [suffix, { cover, ...fields }, d2, body] of versions) write(`content/${day}/${p.slug}${suffix}.json`, { ...fields, images: gallery(d2, p), body });
    }
    if (p.dir && !mediaBase) {
      const used = new Set(versions.flatMap(([, , v, body]) => [...gallery(v, p).map((i) => i.src), ...bodyImages(body)]).filter((x) => x && !isRemote(x)).map((x) => path.posix.normalize(x)));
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
  problems.push({ file: out, level: 'warning', message: `data is ${(bytes / 1e6).toFixed(0)} MB, close to the 1 GB GitHub Pages limit; set CONTENT_BASE and MEDIA_BASE` });
printProblems(problems);
console.log(`${days.length} days, ${[...byDay.values()].reduce((n, l) => n + l.length, 0)} posts, ${(bytes / 1024).toFixed(0)} KB`);
