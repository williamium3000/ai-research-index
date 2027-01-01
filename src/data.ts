// Reads the JSON from build-index: ranking data first, cards by shard, bodies when opened.
// A shard is a public day (YYYY-MM-DD) or, for older papers, a month (YYYY-MM).
import type { Lang } from './i18n.ts';
import type { RankItem } from './rec.ts';
import { toPaper, type Paper, type PaperRow } from './search.ts';

export interface Manifest {
  days: [string, number][];
  papers: string[]; // days of the index, newest first
  contentBase: string;
  mediaBase: string;
}
/** Fields a translation can replace. */
interface CardText {
  title: string;
  tldr: string;
  cover?: { src: string; width?: number; height?: number };
  video?: number | true; // length in seconds when known
  tags?: string[];
}
export interface Card extends CardText {
  slug: string;
  day: string;
  i18n?: Partial<Record<Lang, CardText>>;
  source: string;
  authors: string[];
  more?: number;
  platform: string;
  venue?: string;
  placeholder?: boolean;
}
export interface Post {
  title: string;
  tldr: string;
  abstract?: string;
  date: string;
  type: string;
  area?: string;
  tags?: string[];
  placeholder?: boolean;
  lang?: string;
  images: { src: string; caption?: string; from?: string; license?: string; width?: number; height?: number }[];
  videos?: { src: string; cover: string; by: 'author' | 'us'; caption?: string; lang?: string; from?: string; license?: string; duration?: number }[];
  source: { platform: string; id: string; url: string; title: string; authors: string[]; updated?: string; version?: number; license?: string };
  paper?: { venue?: string; affiliations?: string[]; pdf?: string; code?: string; project?: string };
  generator?: { name: string; model?: string };
  body: string;
  shard: string;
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
const known = new Map<string, RankItem>();

export async function loadRank(day: string): Promise<RankItem[]> {
  const hit = rankCache.get(day);
  if (hit) return hit;
  const { tags, items } = await json<{ tags: string[]; items: Row[] }>(`data/rank/${day}.json`);
  const list = items.map(([slug, type, area, t, quality, heat, minute, vector]) => ({
    slug, day, type, area, tags: t.map((i) => tags[i]), quality, heat, minute,
    vector: vector ? Int8Array.from(atob(vector), (c) => (c.charCodeAt(0) << 24) >> 24) : undefined,
  }));
  rankCache.set(day, list);
  for (const i of list) known.set(i.slug, i);
  return list;
}

/** Finds a post by id alone. An alias resolves to the post it belongs to, so the result can have another slug. */
export async function findItem(slug: string): Promise<RankItem | null> {
  const hit = known.get(slug);
  if (hit) return hit;
  const p = await json<Post | { alias: string }>(`${bases.content}/${encodeURIComponent(slug)}.json`);
  if ('alias' in p) return p.alias === slug ? null : findItem(p.alias);
  await loadRank(p.shard);
  return known.get(slug) ?? null;
}

const cards = new Map<string, Card>();
export const cardOf = (slug: string) => cards.get(slug);
/** Card text in the reader's language, or English when there is no translation. */
export const cardText = (card: Card, lang: Lang): CardText => card.i18n?.[lang] ?? card;
export async function loadCards(days: Iterable<string>): Promise<void> {
  await Promise.all(
    [...new Set(days)].map(async (day) => {
      for (const c of await json<Omit<Card, 'day'>[]>(`data/cards/${day}.json`)) if (!cards.has(c.slug)) cards.set(c.slug, { ...c, day });
    }),
  );
}

/** Papers without a post that were indexed that day. */
export const loadPapers = async (day: string): Promise<Paper[]> => (await json<PaperRow[]>(`data/papers/${day}.json`)).map((r) => toPaper(day, r));
export async function loadAbstract(p: Paper): Promise<string> {
  const text = (await json<Record<string, string>>(`data/abstracts/${p.day}/${p.chunk}.json`))[p.id];
  if (text === undefined) throw new Error(`no abstract for ${p.id}`);
  return text;
}

/** Loads the reader's language when the post has it, otherwise English. */
export function loadPost(slug: string, lang: Lang): Promise<Post> {
  const suffix = cards.get(slug)?.i18n?.[lang] ? `.${lang}` : '';
  return json<Post>(`${bases.content}/${encodeURIComponent(slug + suffix)}.json`);
}

export function mediaUrl(src: string, slug: string): string {
  return `${bases.media}/${encodeURIComponent(slug)}/${src.split('/').map(encodeURIComponent).join('/')}`;
}
