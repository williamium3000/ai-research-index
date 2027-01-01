import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkIds, cleanUrl, slugOf, webId } from '../scripts/lib/ids.mjs';

const examples: { url: string; clean: string; slug: string }[] = JSON.parse(fs.readFileSync(new URL('../shared/id-examples.json', import.meta.url), 'utf8'));

test('web ids match the published examples', () => {
  for (const { url, clean, slug } of examples) {
    assert.equal(cleanUrl(url), clean);
    assert.equal(`web-${webId(url)}`, slug);
    assert.equal(cleanUrl(`https://${clean}`), clean, 'cleaning twice changes nothing');
  }
});

test('escapes characters that folder names cannot hold', () => {
  assert.equal(slugOf('arxiv', 'cs/0112017'), 'arxiv-cs--0112017');
  assert.equal(slugOf('doi', '10.1016/s0140-6736(20)30183-5'), 'doi-10.1016--s0140-6736_2820_2930183-5');
});

test('checks ids for each platform', () => {
  const check = (type: string, s: object) => {
    const src = s as { platform: string; id: string };
    return checkIds(type, src, slugOf(src.platform, src.id)).join('\n');
  };
  const url = 'https://example.com/post-name';
  for (const [type, s] of [
    ['paper', { platform: 'arxiv', id: '1706.03762', aliases: ['openreview-AbC', 'doi-10.1000--x'] }],
    ['paper', { platform: 'openreview', id: 'AbC_1-x' }],
    ['paper', { platform: 'doi', id: '10.1000/xyz123' }],
    ['dataset', { platform: 'hf', id: 'org/Name' }],
    ['dataset', { platform: 'github', id: 'owner/repo.js' }],
    ['blog', { platform: 'web', id: webId(url), url }],
    ['x', { platform: 'x', id: '123' }],
  ] as const) assert.equal(check(type, s), '', JSON.stringify(s));
  for (const [type, s, re] of [
    ['paper', { platform: 'hf', id: 'org/name' }, /must be one of/],
    ['paper', { platform: 'doi', id: '10.1000/XYZ' }, /lower-case DOI/],
    ['paper', { platform: 'doi', id: '10.48550/arxiv.1706.03762' }, /belongs to arXiv/],
    ['paper', { platform: 'openreview', id: 'AbC', aliases: ['acl-1'] }, /must start with/],
    ['dataset', { platform: 'github', id: 'o/r', aliases: ['hf-o--r'] }, /must use its hf id/],
    ['blog', { platform: 'web', id: 'example.com-post-name-00000000', url }, /for this source.url/],
  ] as const) assert.match(check(type, s), re);
  assert.match(checkIds('paper', { platform: 'arxiv', id: '1706.03762' }, 'arxiv-1706.0376').join(), /slug should be/);
});
