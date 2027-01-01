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
summary: Summary
date: 2026-12-31T09:00:00+08:00
${over}
source:
  platform: arxiv
  id: "2412.01230"
  url: https://arxiv.org/abs/2412.01230
  title: T
  authors: [A]
  published: 2024-12-02
${source}
---
Body
`;
function repo(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'posts-'));
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), text);
  }
  return root;
}
const DIR = 'posts/arxiv-2412.01230';
const MD = `${DIR}/index.md`;
const messages = (files: Record<string, string>, opts = {}) => loadPosts(repo(files), opts).problems.map((p) => p.message).join('\n');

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
    [fm().replace('published: 2024', 'published: 2099'), /later than date/],
    [fm('', '  version: v2'), /version must be/],
    [fm('', '  updated: soon'), /updated must be/],
    [fm().replace('2026-12-31T', '2026-02-31T'), /date must be/],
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

test('falls back to the indexing date without a public date', () => {
  const r = loadPosts(repo({ [MD]: fm().replace('  published: 2024-12-02\n', '') }));
  assert.equal(r.posts[0].day, '2026-12-31');
  assert.equal(r.problems[0].level, 'warning');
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

test('skips file checks when images are in object storage', () => {
  const files = { [MD]: fm('cover: a.png') };
  assert.match(messages(files), /not found/);
  assert.equal(messages(files, { remoteMedia: true }), '');
});

test('reads translations and keeps English when one is bad', () => {
  const zh = '---\ntitle: T2\nsummary: S2\n---\nBody 2\n';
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
