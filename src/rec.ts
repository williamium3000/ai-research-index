// 浏览器内推荐：打分 → 打散。全部是纯函数，读者的数据不离开当前设备。
// 每天约 400 篇、一个月约 12,000 篇，直接给全部候选打分只需几毫秒到几十毫秒，
// 所以没有单独的“召回”截断：每篇论文都有机会出现，只是先后不同。

export interface RankItem {
  slug: string;
  day: string;
  type: string;
  channel: string;
  tags: string[];
  quality: number;
  heat: number;
  minute: number; // 发布时间，Unix 分钟
  vector?: Int8Array;
}

export interface Profile {
  v: 1;
  interests: string[]; // 读者主动选的频道
  channels: Record<string, number>;
  tags: Record<string, number>;
  vector: number[];
  vectorWeight: number;
  updated: number; // 上次衰减的时间，毫秒
}

export type Signal = 'open' | 'read' | 'like' | 'save' | 'dislike';

export const WEIGHTS = { interest: 0.45, quality: 0.2, fresh: 0.2, heat: 0.15 };
export const SIGNALS: Record<Signal, number> = { open: 0.5, read: 1.5, like: 2.5, save: 3.5, dislike: -4 };

const DAY = 86_400_000;
const HALF_LIFE = 30 * DAY;
const EXPLORE_EVERY = 10; // 每 10 篇留 1 篇给兴趣以外的内容
const LOOKAHEAD = 60;
const RECENT = 6;

export const emptyProfile = (now: number): Profile => ({
  v: 1,
  interests: [],
  channels: {},
  tags: {},
  vector: [],
  vectorWeight: 0,
  updated: now,
});

/** 记录一次行为。撤销时传 direction = -1。 */
export function learn(p: Profile, item: Pick<RankItem, 'channel' | 'tags' | 'vector'>, signal: Signal, now: number, direction: 1 | -1 = 1): Profile {
  const decay = 2 ** (-Math.max(0, now - p.updated) / HALF_LIFE);
  const w = SIGNALS[signal] * direction;
  const next: Profile = { ...p, channels: {}, tags: {}, updated: now, vectorWeight: p.vectorWeight * decay };
  for (const key of ['channels', 'tags'] as const)
    for (const [k, v] of Object.entries(p[key])) if (Math.abs(v * decay) > 0.05) next[key][k] = v * decay;
  next.channels[item.channel] = (next.channels[item.channel] ?? 0) + w;
  for (const t of item.tags) next.tags[t] = (next.tags[t] ?? 0) + w;
  next.vector = p.vector.map((x) => x * decay);
  if (item.vector) {
    if (next.vector.length !== item.vector.length) next.vector = new Array(item.vector.length).fill(0);
    next.vector = next.vector.map((x, i) => x + (w * item.vector![i]) / 127);
    next.vectorWeight += Math.abs(w);
  }
  return next;
}

/** 兴趣分，-1 到 1；没有任何记录时为 0。 */
export function interest(p: Profile, item: RankItem, profileNorm = norm(p.vector)): number {
  const chosen = p.interests.length ? (p.interests.includes(item.channel) ? 0.8 : -0.4) : 0;
  const channel = Math.tanh((p.channels[item.channel] ?? 0) / 10 + chosen);
  let sum = 0;
  for (const t of item.tags) sum += p.tags[t] ?? 0;
  const topical = Math.max(-1, Math.min(1, 0.7 * channel + 0.6 * Math.tanh(sum / 5)));
  if (!item.vector || item.vector.length !== p.vector.length || !profileNorm) return topical;
  // 行为越多，越相信向量。
  const trust = 0.6 * Math.tanh(p.vectorWeight / 8);
  return (1 - trust) * topical + trust * cosine(p.vector, item.vector, profileNorm);
}

const norm = (v: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s);
};

function cosine(a: ArrayLike<number>, b: ArrayLike<number>, na = norm(a)): number {
  let dot = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (na * Math.sqrt(nb)) : 0;
}

export interface Scored {
  item: RankItem;
  score: number;
  interest: number;
}

export function score(p: Profile, items: RankItem[], opts: { newest: number; days?: number; shown?: Record<string, number> }): Scored[] {
  const pn = norm(p.vector);
  const halfLife = (opts.days ?? 30) / 2; // 新鲜度随所选时间范围缩放
  return items
    .map((item) => {
      const i = interest(p, item, pn);
      const age = Math.max(0, opts.newest - item.minute) / 1440;
      const base =
        WEIGHTS.interest * ((i + 1) / 2) + WEIGHTS.quality * item.quality + WEIGHTS.fresh * 2 ** (-age / halfLife) + WEIGHTS.heat * item.heat;
      // 划过却没点开的，刷新后往后排。
      return { item, interest: i, score: base - 0.08 * Math.min(3, opts.shown?.[item.slug] ?? 0) };
    })
    .sort((a, b) => b.score - a.score || (a.item.slug < b.item.slug ? -1 : 1));
}

const topic = (it: RankItem) => it.tags[0] ?? it.channel;

function similarity(a: RankItem, b: RankItem): number {
  const shared = a.tags.filter((t) => b.tags.includes(t)).length;
  const s = (a.channel === b.channel ? 0.35 : 0) + Math.min(0.65, shared * 0.35);
  return a.vector && b.vector && a.vector.length === b.vector.length ? Math.max(s, cosine(a.vector, b.vector)) : s;
}

/** 按需产出排好的顺序：避免相同主标签相邻，并定期插入兴趣以外的内容。 */
export function* arrange(scored: Scored[], random: () => number = Math.random): Generator<RankItem> {
  const rest = scored.slice();
  const recent: RankItem[] = [];
  const personalised = scored.some((s) => s.interest !== 0);
  const exploreAt = 4 + Math.floor(random() * 5);
  for (let n = 0; rest.length; n++) {
    const last = recent[recent.length - 1];
    const fresh = (s: Scored) => !last || topic(s.item) !== topic(last);
    let pick = -1;
    if (personalised && n % EXPLORE_EVERY === exploreAt) {
      const outside: number[] = [];
      for (let i = 0; i < rest.length && outside.length < 200; i++) if (rest[i].interest <= 0 && fresh(rest[i])) outside.push(i);
      if (outside.length) pick = outside[Math.floor(random() * outside.length)];
    }
    if (pick < 0) {
      let best = -Infinity;
      let looked = 0;
      for (let i = 0; i < rest.length && looked < LOOKAHEAD; i++) {
        if (!fresh(rest[i])) continue;
        looked++;
        let near = 0;
        recent.forEach((r, k) => (near = Math.max(near, similarity(rest[i].item, r) * ((k + 1) / recent.length))));
        const v = rest[i].score - 0.12 * near;
        if (v > best) {
          best = v;
          pick = i;
        }
      }
    }
    if (pick < 0) pick = 0; // 剩下的全是同一主题
    const [chosen] = rest.splice(pick, 1);
    recent.push(chosen.item);
    if (recent.length > RECENT) recent.shift();
    yield chosen.item;
  }
}

export function recommend(p: Profile, items: RankItem[], opts: { newest: number; shown?: Record<string, number>; days?: number; opened?: Set<string>; random?: () => number }): Generator<RankItem> {
  const seen = opts.opened ?? new Set<string>();
  const unread = items.filter((i) => !seen.has(i.slug));
  const read = items.filter((i) => seen.has(i.slug));
  return (function* () {
    yield* arrange(score(p, unread, opts), opts.random);
    yield* arrange(score(p, read, opts), opts.random); // 看过的放最后，不会丢
  })();
}

export function similar(target: RankItem, items: RankItem[], count: number): RankItem[] {
  return items
    .filter((i) => i.slug !== target.slug)
    .map((item) => ({ item, s: similarity(target, item) + 0.05 * item.quality }))
    .filter((x) => x.s >= 0.3)
    .sort((a, b) => b.s - a.s)
    .slice(0, count)
    .map((x) => x.item);
}
