import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bodyImages, loadPosts, loadSignals } from '../scripts/lib/posts.mjs';

const fm = (over = '', source = '') => `---
schema: 1
type: paper
title: 标题
summary: 摘要
date: 2026-12-31T09:00:00+08:00
${over}
source:
  platform: arxiv
  id: "2412.01230"
  url: https://arxiv.org/abs/2412.01230
  title: T
  authors: [A]
${source}
---
正文
`;
function repo(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'posts-'));
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), text);
  }
  return root;
}
const MD = 'posts/2026-12/31/arxiv-2412.01230.md';
const messages = (files: Record<string, string>, opts = {}) => loadPosts(repo(files), opts).problems.map((p) => p.message).join('\n');

test('合格的 md 和 folder 都能读取', () => {
  const img = 'posts/2026-12/31/arxiv-2412.01230/a.png';
  assert.equal(loadPosts(repo({ [MD]: fm() })).posts.length, 1);
  const r = loadPosts(repo({ 'posts/2026-12/31/arxiv-2412.01230/index.md': fm('cover: a.png'), [img]: 'x' }));
  assert.deepEqual(r.problems, []);
  assert.equal(r.posts[0].day, '2026-12-31');
});

test('拦下常见错误', () => {
  const cases: [string, RegExp][] = [
    [fm().replace('"2412.01230"', '2412.01230'), /必须加引号/],
    [fm().replace('title: 标题', ''), /缺少 title/],
    [fm().replace('2026-12-31T', '2026-12-30T'), /但文件放在/],
    [fm().replace('2026-12-31T', '2026-02-31T'), /date 必须是/],
    [fm('cover: ../x.png'), /folder 之外/],
    [fm('cover: a.png'), /单个 md 不能引用本地图片/],
    [fm('cover: "javascript:alert(1)//.png"'), /不是相对路径/],
    [fm('', '  license: javascript:alert(1)'), /许可证网址/],
    [fm().replace('https://arxiv.org/abs/2412.01230', 'javascript:alert(1)'), /source.url/],
    ['没有 frontmatter', /缺少 frontmatter/],
    ['---\na: [\n---\n', /./],
  ];
  for (const [text, re] of cases) {
    const { posts, problems } = loadPosts(repo({ [MD]: text }));
    assert.equal(posts.length, 0, text);
    assert.match(problems.map((p) => p.message).join('\n'), re);
  }
});

test('一篇坏 post 不影响其他', () => {
  const r = loadPosts(repo({ [MD]: fm(), 'posts/2026-12/31/arxiv-1.md': '坏的' }));
  assert.equal(r.posts.length, 1);
  assert.equal(r.problems.length, 1);
});

test('slug 和别名重复会报错', () => {
  const other = fm('', '  aliases: [arxiv-2412.01230]').replace('id: "2412.01230"', 'id: "9999.00001"');
  assert.match(messages({ [MD]: fm(), 'posts/2026-12/31/arxiv-9999.00001.md': other }), /重复/);
});

test('图片在对象存储时不检查文件', () => {
  const files = { 'posts/2026-12/31/arxiv-2412.01230/index.md': fm('cover: a.png') };
  assert.match(messages(files), /找不到/);
  assert.equal(messages(files, { remoteMedia: true }), '');
});

test('预留类型只警告', () => {
  const r = loadPosts(repo({ [MD]: fm().replace('type: paper', 'type: dataset') }));
  assert.equal(r.posts.length, 0);
  assert.equal(r.problems[0].level, 'warning');
});

test('忽略代码里的图片语法', () => {
  assert.deepEqual(bodyImages('![a](x.png)\n`![b](y.png)`\n```\n![c](z.png)\n```\n'), ['x.png']);
});

test('推荐数据的分数和向量会校验', () => {
  const v = Buffer.from(new Int8Array(4)).toString('base64');
  const root = repo({ 'signals/2026-12/31.json': JSON.stringify({ model: 'm', items: { a: { quality: 2 }, b: { heat: 0.3, vector: v } } }) });
  const s = loadSignals(root, '2026-12-31');
  assert.deepEqual(Object.keys(s.items), ['b']);
  assert.equal(s.problems.length, 1);
});
