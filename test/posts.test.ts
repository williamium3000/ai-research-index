import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bodyImages, loadPosts, loadSignals } from '../scripts/lib/posts.mjs';

const fm = (over = '', source = '') => `---
schema: 1
type: paper
title: Title
tldr: Summary
date: 2024-12-02
${over}
source:
  platform: arxiv
  id: "2412.01230"
  url: https://arxiv.org/abs/2412.01230
  title: T
  authors: [A]
${source}
---
Body
`;
function repo(files: Record<string, string | Buffer>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'posts-'));
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), text);
  }
  return root;
}
const DIR = 'posts/arxiv-2412.01230';
const MD = `${DIR}/index.md`;
const messages = (files: Record<string, string | Buffer>, opts = {}) => loadPosts(repo(files), opts).problems.map((p) => p.message).join('\n');

test('reads a post folder with and without images', () => {
  assert.equal(loadPosts(repo({ [MD]: fm() })).posts.length, 1);
  const r = loadPosts(repo({ [MD]: fm('cover: a.png'), [`${DIR}/a.png`]: 'x' }));
  assert.deepEqual(r.problems, []);
  assert.equal(r.posts[0].day, '2024-12-02');
});

test('rejects common mistakes', () => {
  const cases: [string, RegExp][] = [
    [fm().replace('"2412.01230"', '2412.01230'), /must be quoted/],
    [fm().replace('title: Title', ''), /missing title/],
    [fm().replace('id: "2412.01230"', 'id: "2412.01230v2"'), /must not include the arXiv version/],
    [fm().replace('2024-12-02', '2024-12-02T09:00:00Z'), /date must be/],
    [fm().replace('2024-12-02', '2999-01-01'), /in the future/],
    [fm().replace('tldr: Summary', ''), /missing tldr/],
    [fm('abstract: [a]'), /abstract must be/],
    [fm('', '  version: v2'), /version must be/],
    [fm('', '  updated: soon'), /updated must be/],
    [fm().replace('2024-12-02', '2024-02-31'), /date must be/],
    [fm('cover: ../x.png'), /outside the folder/],
    [fm('cover: a.png'), /not found/],
    [fm('cover: "javascript:alert(1)//.png"'), /is not a relative path/],
    [fm('', '  license: javascript:alert(1)'), /licence URL/],
    [fm().replace('https://arxiv.org/abs/2412.01230', 'javascript:alert(1)'), /source.url/],
    ['no frontmatter', /missing frontmatter/],
    ['---\na: [\n---\n', /./],
  ];
  for (const [text, re] of cases) {
    const { posts, problems } = loadPosts(repo({ [MD]: text }));
    assert.equal(posts.length, 0, text);
    assert.match(problems.map((p) => p.message).join('\n'), re);
  }
});

test('rejects a single md that is not in a folder', () => {
  const r = loadPosts(repo({ [MD]: fm(), [`${DIR}.md`]: fm() }));
  assert.equal(r.posts.length, 1);
  assert.match(r.problems[0].message, /must be a folder/);
});

test('one bad post does not affect the others', () => {
  const r = loadPosts(repo({ [MD]: fm(), 'posts/arxiv-1/index.md': 'bad' }));
  assert.equal(r.posts.length, 1);
  assert.equal(r.problems.length, 1);
});

test('rejects the old layout with date folders', () => {
  assert.match(messages({ 'posts/2026-12/31/arxiv-2412.01230/index.md': fm() }), /directly under/);
});

test('a paper on arXiv must live under its arXiv id', () => {
  const other = fm('', '  aliases: [arxiv-2412.01230]').replace('platform: arxiv', 'platform: openreview').replace('id: "2412.01230"', 'id: AbC');
  assert.match(messages({ 'posts/openreview-AbC/index.md': other }), /must use its arxiv id/);
});

test('duplicate slugs and aliases are errors', () => {
  const other = fm('', '  aliases: [arxiv-2412.01230]').replace('id: "2412.01230"', 'id: "9999.00001"');
  assert.match(messages({ [MD]: fm(), 'posts/arxiv-9999.00001/index.md': other }), /duplicate/);
});

test('images must say where they came from', () => {
  const at = (extra: string) => messages({ [MD]: fm(`images: [{src: a.png${extra}}]`), [`${DIR}/a.png`]: 'x' });
  assert.equal(at(', from: "https://example.com/paper.pdf", license: "https://example.com/licence"'), '');
  assert.match(at(''), /from must be/);
  assert.match(at(', from: paper'), /from must be/);
  assert.match(at(', from: "https://example.com", license: MIT'), /license must be/);
});

test('rejects images on other sites', () => {
  const url = 'https://example.com/a.png';
  for (const opts of [{}, { remoteMedia: true }]) {
    assert.match(messages({ [MD]: fm(`cover: "${url}"`) }, opts), /on another site/);
    assert.match(messages({ [MD]: fm(`images: [{src: "${url}", from: "https://example.com"}]`) }, opts), /on another site/);
    assert.match(messages({ [MD]: `${fm()}\n![a](${url})\n` }, opts), /on another site/);
  }
});

test('checks videos', () => {
  const box = (type: string, ...parts: Buffer[]) => {
    const body = Buffer.concat(parts);
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length + 8);
    head.write(type, 4, 'latin1');
    return Buffer.concat([head, body]);
  };
  const mp4 = ({ codec = 'avc1', width = 1280, height = 720, late = false } = {}) => {
    const mvhd = Buffer.alloc(100);
    mvhd.writeUInt32BE(1000, 12);
    mvhd.writeUInt32BE(65_000, 16);
    const entry = Buffer.alloc(78);
    entry.writeUInt16BE(width, 24);
    entry.writeUInt16BE(height, 26);
    const moov = box('moov', box('mvhd', mvhd), box(codec, entry));
    const mdat = box('mdat', Buffer.alloc(64));
    return Buffer.concat([box('ftyp', Buffer.from('isom')), ...(late ? [mdat, moov] : [moov, mdat])]);
  };
  const at = (file: Buffer | null, over: object = {}, opts = {}) => {
    const v = { src: 'a.mp4', cover: 'a.png', by: 'us', ...over };
    return messages({ [MD]: fm(`videos: [${JSON.stringify(v)}]`), [`${DIR}/a.png`]: 'x', ...(file && { [`${DIR}/a.mp4`]: file }) }, opts);
  };
  assert.equal(at(mp4()), '');
  assert.equal(at(mp4({ width: 720, height: 1280 }), { by: 'author', from: 'https://example.com/v', lang: 'zh', caption: 'C' }), '');
  assert.equal(at(null, {}, { remoteMedia: true }), '');
  assert.match(at(null), /not found/);
  assert.match(at(Buffer.from('nope')), /not a readable MP4/);
  assert.match(at(mp4({ codec: 'hvc1' })), /must use H.264/);
  assert.match(at(mp4({ width: 1920, height: 1080 })), /limit is 720p/);
  assert.match(at(mp4({ late: true })), /faststart/);
  assert.match(at(Buffer.alloc(50 * 1024 * 1024 + 1)), /larger than 50 MB/);
  assert.match(at(mp4(), { src: 'https://example.com/a.mp4' }), /on another site/);
  assert.match(at(mp4(), { cover: undefined }), /cover: must be/);
  assert.match(at(mp4(), { by: 'them' }), /by must be/);
  assert.match(at(mp4(), { by: 'author' }), /from must be/);
});

test('skips file checks when images are in object storage', () => {
  const files = { [MD]: fm('cover: a.png') };
  assert.match(messages(files), /not found/);
  assert.equal(messages(files, { remoteMedia: true }), '');
});

test('reads translations and keeps English when one is bad', () => {
  const zh = '---\ntitle: T2\ntldr: S2\n---\nBody 2\n';
  const file = MD.replace('.md', '.zh.md');
  const good = loadPosts(repo({ [MD]: fm(), [file]: zh }));
  assert.deepEqual(good.problems, []);
  assert.equal(good.posts[0].translations.zh!.data.title, 'T2');
  const bad = loadPosts(repo({ [MD]: fm(), [file]: zh.replace('title: T2', 'date: 2026-12-31') }));
  assert.equal(bad.posts.length, 1);
  assert.equal(bad.posts[0].translations.zh, undefined);
  assert.match(bad.problems.map((p) => p.message).join('\n'), /belongs in the English file/);
  assert.match(messages({ [file]: zh }), /no index.md/);
});

test('reserved types only warn', () => {
  const r = loadPosts(repo({ 'posts/hf-org--name/index.md': fm().replace('type: paper', 'type: dataset').replace('platform: arxiv', 'platform: hf').replace('id: "2412.01230"', 'id: org/name') }));
  assert.equal(r.posts.length, 0);
  assert.equal(r.problems[0].level, 'warning');
});

test('ids.json covers drafts, broken posts, reserved types and aliases', () => {
  const { ids } = loadPosts(repo({
    [MD]: fm('draft: true', '  aliases: [openreview-AbC]'),
    'posts/arxiv-2412.00002/index.md': fm('cover: gone.png').replace('2412.01230"', '2412.00002"'),
    'posts/hf-Org--name/index.md': fm().replace('type: paper', 'type: dataset').replace('platform: arxiv', 'platform: hf').replace('id: "2412.01230"', 'id: Org/name'),
    'posts/arxiv-2412.00003/index.md': 'bad',
  }));
  assert.deepEqual(ids, {
    'arxiv-2412.00002': 'arxiv-2412.00002',
    'arxiv-2412.00003': 'arxiv-2412.00003',
    'arxiv-2412.01230': 'arxiv-2412.01230',
    'hf-org--name': 'hf-Org--name',
    'openreview-abc': 'arxiv-2412.01230',
  });
});

test('ignores image syntax inside code', () => {
  assert.deepEqual(bodyImages('![a](x.png)\n`![b](y.png)`\n```\n![c](z.png)\n```\n'), ['x.png']);
});

test('validates ranking scores and vectors', () => {
  const v = Buffer.from(new Int8Array(4)).toString('base64');
  const root = repo({ 'signals/2026-12/31.json': JSON.stringify({ model: 'm', items: { a: { quality: 2 }, b: { heat: 0.3, vector: v } } }) });
  const s = loadSignals(root);
  assert.deepEqual(Object.keys(s.items), ['b']);
  assert.equal(s.problems.length, 1);
});

test('newer ranking files override older ones and keep the rest', () => {
  const v = Buffer.from(new Int8Array(4)).toString('base64');
  const file = (items: object) => JSON.stringify({ model: 'm', items });
  const s = loadSignals(repo({ 'signals/2026-12/30.json': file({ a: { quality: 0.9, heat: 0.1, vector: v } }), 'signals/2026-12/31.json': file({ a: { heat: 0.7 } }) }));
  assert.deepEqual(s.items.a, { quality: 0.9, heat: 0.7, vector: v, model: 'm' });
});
