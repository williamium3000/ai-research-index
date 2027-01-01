// Turns the posts branch into the JSON the site reads:
//   data/manifest.json       which shards exist and how many posts each has
//   data/ids.json            every id and alias, mapped to its folder; for whoever adds posts
//   data/rank/<shard>.json   ranking data; small, loaded first
//   data/cards/<shard>.json  card data
//   content/<slug>.json      post in English, loaded when opened
//   content/<slug>.zh.json   the same post translated, when it exists
//   content/<alias>.json     { alias: <slug> }, so links to an alias open the post
//   content/<slug>/...       local images
// A shard is one public day (YYYY-MM-DD) for the newest days and one month (YYYY-MM) before that,
// so indexing old papers does not create a file for every day in history.
// Environment: POSTS_DIR, CONTENT_BASE, MEDIA_BASE (see README)
import fs from 'node:fs';
import path from 'node:path';
import { imageSize } from 'image-size';
import { bodyImages, loadPosts, loadSignals, printProblems } from './lib/posts.mjs';

const root = process.env.POSTS_DIR || '.posts';
const out = process.env.INDEX_OUT || 'public';
const contentBase = process.env.CONTENT_BASE || '';
const mediaBase = process.env.MEDIA_BASE || '';
const PAGES_WARN = 800 * 1024 * 1024;

for (const [k, v] of Object.entries({ CONTENT_BASE: contentBase, MEDIA_BASE: mediaBase }))
  if (v && !/^https:\/\//.test(v)) throw new Error(`${k} must be an https address`);

const { posts, problems, ids } = loadPosts(root, { remoteMedia: Boolean(mediaBase) });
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
  if (mediaBase) return {};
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

const DAILY = 45; // must stay longer than the site's month range plus its grace days
const live = posts.filter((p) => !p.data.draft);
const newest = live.reduce((d, p) => (p.day > d ? p.day : d), '');
const dailyFrom = newest && new Date(Date.parse(newest) - DAILY * 86_400_000).toISOString().slice(0, 10);
const byDay = new Map();
for (const p of live) {
  const shard = p.day >= dailyFrom ? p.day : p.day.slice(0, 7);
  if (!byDay.has(shard)) byDay.set(shard, []);
  byDay.get(shard).push(p);
}
const days = [...byDay.keys()].sort().reverse();
const sig = loadSignals(root);
problems.push(...sig.problems);

for (const day of days) {
  const list = byDay.get(day).sort((a, b) => b.day.localeCompare(a.day) || Date.parse(b.data.date) - Date.parse(a.data.date) || a.slug.localeCompare(b.slug));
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
    const row = [p.slug, d.type, channel, (d.tags ?? []).map(tagId), it.quality ?? 0.5, it.heat ?? 0.5, Date.parse(p.day) / 60000];
    if (it.vector && it.model === sig.model) row.push(it.vector);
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
      for (const [suffix, { cover, ...fields }, d2, body] of versions) write(`content/${p.slug}${suffix}.json`, { ...fields, shard: day, images: gallery(d2, p), body });
      for (const alias of s.aliases ?? []) if (alias.toLowerCase() !== p.slug.toLowerCase()) write(`content/${alias}.json`, { alias: p.slug });
    }
    if (!mediaBase) {
      const used = new Set(versions.flatMap(([, , v, body]) => [...gallery(v, p).map((i) => i.src), ...bodyImages(body)]).map((x) => path.posix.normalize(x)));
      for (const src of used) {
        const to = path.join(out, 'content', p.slug, src);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(path.join(p.dir, src), to);
        bytes += fs.statSync(to).size;
      }
    }
  }
  write(`data/rank/${day}.json`, { tags, items: rank });
  write(`data/cards/${day}.json`, cards);
}
write('data/ids.json', ids);
write('data/manifest.json', {
  days: days.map((d) => [d, byDay.get(d).length]),
  contentBase,
  mediaBase,
});

if (bytes > PAGES_WARN)
  problems.push({ file: out, level: 'warning', message: `data is ${(bytes / 1e6).toFixed(0)} MB, close to the 1 GB GitHub Pages limit; set CONTENT_BASE and MEDIA_BASE` });
printProblems(problems);
console.log(`${days.length} shards, ${[...byDay.values()].reduce((n, l) => n + l.length, 0)} posts, ${(bytes / 1024).toFixed(0)} KB`);
