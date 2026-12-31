import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, emptyProfile, interest, learn, recommend, score, similar, type Profile, type RankItem } from '../src/rec.ts';

const NOW = Date.parse('2026-12-31T12:00:00Z');
const NEWEST = NOW / 60000;
const CHANNELS = ['llm', 'agent', 'vision', 'generation', 'robotics', 'audio'];

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
/** 每个频道一个向量中心，论文是中心加噪声。 */
function catalog(n: number, vectors = false): RankItem[] {
  const r = rng(7);
  const dim = 128;
  const centers = CHANNELS.map(() => Array.from({ length: dim }, () => r() - 0.5));
  return Array.from({ length: n }, (_, i) => {
    const c = Math.floor(r() * CHANNELS.length);
    const item: RankItem = {
      slug: `p-${i}`,
      day: '2026-12-31',
      type: 'paper',
      channel: CHANNELS[c],
      tags: [`${CHANNELS[c]}-t${Math.floor(r() * 8)}`, `${CHANNELS[c]}-t${Math.floor(r() * 8)}`],
      quality: r(),
      heat: r(),
      minute: NEWEST - Math.floor(r() * 30 * 1440),
    };
    if (vectors) {
      const v = centers[c].map((x) => x + (r() - 0.5) * 0.6);
      const len = Math.hypot(...v);
      item.vector = Int8Array.from(v, (x) => Math.round((x / len) * 127));
    }
    return item;
  });
}
const take = (g: Generator<RankItem>, n: number) => {
  const out: RankItem[] = [];
  for (const x of g) if (out.push(x) >= n) break;
  return out;
};
function reader(items: RankItem[], channel: string): Profile {
  let p = emptyProfile(NOW);
  for (const it of items.filter((i) => i.channel === channel).slice(0, 8)) p = learn(p, it, 'like', NOW);
  return p;
}
const share = (list: RankItem[], c: string) => list.filter((i) => i.channel === c).length / list.length;

for (const vectors of [false, true]) {
  test(`不同兴趣的读者看到明显不同的首页（向量：${vectors}）`, () => {
    const items = catalog(2000, vectors);
    const feeds = ['llm', 'vision', 'audio'].map((c) => ({ c, feed: take(recommend(reader(items, c), items, { newest: NEWEST, random: rng(1) }), 40) }));
    for (const { c, feed } of feeds) assert.ok(share(feed, c) >= 0.5, `${c} 占 ${share(feed, c)}`);
    for (const a of feeds) for (const b of feeds) {
      if (a === b) continue;
      const ids = new Set(a.feed.map((i) => i.slug));
      assert.ok(b.feed.filter((i) => ids.has(i.slug)).length <= 8, '重合过多');
    }
  });
}

test('相同主标签不会连续出现', () => {
  const items = catalog(2000);
  for (const p of [emptyProfile(NOW), reader(items, 'llm')]) {
    const feed = take(recommend(p, items, { newest: NEWEST, random: rng(2) }), 300);
    for (let i = 1; i < feed.length; i++) assert.notEqual(feed[i].tags[0], feed[i - 1].tags[0]);
  }
});

test('留有约一成兴趣以外的内容', () => {
  const items = catalog(2000);
  const feed = take(recommend(reader(items, 'llm'), items, { newest: NEWEST, random: rng(3) }), 100);
  assert.ok(feed.filter((i) => i.channel !== 'llm').length >= 10);
});

test('每篇论文恰好出现一次，看过的排在最后', () => {
  const items = catalog(200);
  const opened = new Set(items.slice(0, 20).map((i) => i.slug));
  const all = [...recommend(emptyProfile(NOW), items, { newest: NEWEST, opened })];
  assert.equal(new Set(all.map((i) => i.slug)).size, 200);
  assert.ok(all.slice(-20).every((i) => opened.has(i.slug)));
});

test('不感兴趣会降低同类内容，撤销后恢复', () => {
  const [item] = catalog(1);
  const p0 = emptyProfile(NOW);
  const p1 = learn(p0, item, 'dislike', NOW);
  assert.ok(interest(p1, item) < 0);
  assert.equal(interest(learn(p1, item, 'dislike', NOW, -1), item), 0);
});

test('兴趣随时间衰减', () => {
  const [item, other] = [catalog(1)[0], { ...catalog(1)[0], channel: 'theory', tags: ['x'] }];
  const p = learn(emptyProfile(NOW), item, 'like', NOW);
  assert.ok(interest(learn(p, other, 'open', NOW + 60 * 86_400_000), item) < interest(p, item) / 2);
});

test('冷启动时选了方向，该方向靠前', () => {
  const items = catalog(1000);
  const feed = take(recommend({ ...emptyProfile(NOW), interests: ['robotics'] }, items, { newest: NEWEST, random: rng(5) }), 30);
  assert.ok(share(feed, 'robotics') > 0.4, String(share(feed, 'robotics')));
});

test('划过没点开的内容，下次往后排', () => {
  const items = catalog(500);
  const first = take(recommend(emptyProfile(NOW), items, { newest: NEWEST, random: rng(6) }), 20);
  const shown = Object.fromEntries(first.map((i) => [i.slug, 2]));
  const second = take(recommend(emptyProfile(NOW), items, { newest: NEWEST, shown, random: rng(6) }), 20);
  assert.ok(second.filter((i) => shown[i.slug]).length <= 5);
});

test('相似论文来自同一主题', () => {
  const items = catalog(500);
  const list = similar(items[0], items, 6);
  assert.equal(list.length, 6);
  assert.ok(list.every((i) => i.channel === items[0].channel && i.slug !== items[0].slug));
});

test('一个月 12,000 篇带向量也足够快', () => {
  const items = catalog(12_000, true);
  const p = reader(items, 'llm');
  const t = performance.now();
  take(arrange(score(p, items, { newest: NEWEST })), 60);
  const ms = performance.now() - t;
  console.log(`12,000 篇首屏排序 ${ms.toFixed(0)} ms`);
  assert.ok(ms < 1000);
});
