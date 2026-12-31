// 读取 build-index 生成的 JSON。排序数据先加载，卡片按天加载，正文点开才加载。
import type { RankItem } from './rec.ts';

export interface Manifest {
  days: [string, number][];
  contentBase: string;
  mediaBase: string;
}
export interface Card {
  slug: string;
  day: string;
  title: string;
  summary: string;
  text?: string;
  cover?: { src: string; width?: number; height?: number };
  source: string;
  authors: string[];
  more?: number;
  platform: string;
  venue?: string;
  placeholder?: boolean;
}
export interface Post {
  title: string;
  summary: string;
  date: string;
  type: string;
  channel?: string;
  tags?: string[];
  placeholder?: boolean;
  highlights?: string[];
  images: { src: string; caption?: string; width?: number; height?: number }[];
  source: { platform: string; id: string; url: string; title: string; authors: string[]; published?: string; license?: string };
  paper?: { venue?: string; affiliations?: string[]; pdf?: string; code?: string; project?: string };
  generator?: { name: string; model?: string };
  body: string;
}

const cache = new Map<string, Promise<unknown>>();
function json<T>(url: string, init?: RequestInit): Promise<T> {
  let p = cache.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url, init).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.json() as Promise<T>;
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

let bases = { content: 'content', media: 'content' };
const trim = (s: string) => s.replace(/\/+$/, '');

export async function loadManifest(): Promise<Manifest> {
  const m = await json<Manifest>('data/manifest.json', { cache: 'no-cache' });
  const content = trim(m.contentBase || 'content');
  bases = { content, media: trim(m.mediaBase || 'content') };
  return m;
}

type Row = [string, string, string, number[], number, number, number, string?];
const rankCache = new Map<string, RankItem[]>();

export async function loadRank(day: string): Promise<RankItem[]> {
  const hit = rankCache.get(day);
  if (hit) return hit;
  const { tags, items } = await json<{ tags: string[]; items: Row[] }>(`data/rank/${day}.json`);
  const list = items.map(([slug, type, channel, t, quality, heat, minute, vector]) => ({
    slug, day, type, channel, tags: t.map((i) => tags[i]), quality, heat, minute,
    vector: vector ? Int8Array.from(atob(vector), (c) => (c.charCodeAt(0) << 24) >> 24) : undefined,
  }));
  rankCache.set(day, list);
  return list;
}

const cards = new Map<string, Card>();
export const cardOf = (slug: string) => cards.get(slug);
export async function loadCards(days: Iterable<string>): Promise<void> {
  await Promise.all(
    [...new Set(days)].map(async (day) => {
      for (const c of await json<Omit<Card, 'day'>[]>(`data/cards/${day}.json`)) if (!cards.has(c.slug)) cards.set(c.slug, { ...c, day });
    }),
  );
}

export const loadPost = (day: string, slug: string) => json<Post>(`${bases.content}/${day}/${encodeURIComponent(slug)}.json`);

export function mediaUrl(src: string, day: string, slug: string): string {
  if (/^https:\/\//i.test(src)) return src;
  return `${bases.media}/${day}/${encodeURIComponent(slug)}/${src.split('/').map(encodeURIComponent).join('/')}`;
}
