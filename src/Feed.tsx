import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { channelName } from './config.ts';
import { cardOf, loadCards, mediaUrl, type Card } from './data.ts';
import { Icon } from './icons.tsx';
import type { RankItem } from './rec.ts';
import { markShown, toggle, useStore } from './store.ts';

const PAGE = 24;
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** 封面高宽比，限制在 4:3 到 3:4 之间。 */
export function coverRatio(card: Card): number {
  const { cover } = card;
  if (!cover) return [4 / 3, 5 / 4, 1][hash(card.slug) % 3];
  if (!cover.width || !cover.height) return 4 / 3;
  return Math.min(4 / 3, Math.max(3 / 4, cover.height / cover.width));
}
export const postHref = (day: string, slug: string) => `?p=${day}/${encodeURIComponent(slug)}`;

export function TextCover({ text, channel }: { text: string; channel: string }) {
  return (
    <div className="text-cover" data-channel={channel}>
      <span className="text-cover-channel">{channelName(channel)}</span>
      <p className={[...text].length > 22 ? 'long' : undefined}>
        {/* 优先在标点处换行 */}
        {text.split(/(?<=[，。；：、！？])/).map((part, i) => <span key={i}>{part}</span>)}
      </p>
    </div>
  );
}

const CardView = memo(function CardView({ item, liked, onOpen, watch }: { item: RankItem; liked: boolean; onOpen: (i: RankItem) => void; watch: (el: Element | null) => void }) {
  const card = cardOf(item.slug)!;
  const [broken, setBroken] = useState(false);
  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    onOpen(item);
  };
  const by = card.authors[0] + (card.authors.length + (card.more ?? 0) > 1 ? ' 等' : '');
  return (
    <article className="card" ref={watch} data-slug={item.slug}>
      <a href={postHref(item.day, item.slug)} onClick={open} aria-label={card.title}>
        <div className="cover" style={{ aspectRatio: 1 / coverRatio(card) }}>
          {card.cover && !broken ? (
            <img src={mediaUrl(card.cover.src, item.day, item.slug)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
          ) : (
            <TextCover text={card.text ?? card.title} channel={item.channel} />
          )}
          {card.placeholder && <span className="badge">示例</span>}
        </div>
        <h3>{card.title}</h3>
      </a>
      <footer>
        <span className="by" title={card.source}>{by}</span>
        <button className="like" aria-pressed={liked} aria-label={liked ? '取消点赞' : '点赞'} onClick={() => toggle('likes', item)}>
          <Icon name="heart" fill={liked} />
        </button>
      </footer>
    </article>
  );
});

function useColumns(ref: React.RefObject<HTMLElement | null>) {
  const [n, setN] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setN(Math.max(2, Math.min(6, Math.floor((el.clientWidth + 20) / 240))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return n;
}

/** source 每次变化都从头开始；它是生成器，滑到哪排到哪。 */
export function Feed({ source, onOpen, track, empty }: { source: () => Iterator<RankItem>; onOpen: (i: RankItem) => void; track?: boolean; empty: React.ReactNode }) {
  const { likes, hidden } = useStore();
  const [items, setItems] = useState<RankItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'idle' | 'done' | 'error'>('loading');
  const root = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const columns = useColumns(root);
  const run = useRef({ it: null as Iterator<RankItem> | null, busy: false, pending: [] as RankItem[] });

  const more = useMemo(
    () => async (r: typeof run.current) => {
      if (r.busy || !r.it) return;
      r.busy = true;
      setStatus('loading');
      let done = false;
      while (r.pending.length < PAGE) {
        const n = r.it.next();
        if (n.done) {
          done = true;
          break;
        }
        r.pending.push(n.value);
      }
      try {
        await loadCards(r.pending.map((i) => i.day));
        if (run.current !== r) return;
        const batch = r.pending.filter((i) => cardOf(i.slug));
        r.pending = [];
        setItems((old) => [...old, ...batch]);
        setStatus(done ? 'done' : 'idle');
      } catch {
        if (run.current === r) setStatus('error');
      } finally {
        r.busy = false;
      }
    },
    [],
  );

  useEffect(() => {
    const r = { it: source(), busy: false, pending: [] };
    run.current = r;
    setItems([]);
    void more(r);
    return () => {
      run.current = { it: null, busy: false, pending: [] };
    };
  }, [source, more]);

  // 每批加载完都重新观察：如果底部仍在视野内，会立刻再加载一批。
  useEffect(() => {
    if (status !== 'idle') return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && void more(run.current), { rootMargin: '1200px' });
    io.observe(sentinel.current!);
    return () => io.disconnect();
  }, [status, more]);

  // 在屏幕上停留 1 秒算“看到过”，用于下次刷新时换新内容。
  const watcher = useMemo(() => {
    if (!track) return null;
    const timers = new Map<Element, number>();
    const seen = new Set<string>();
    let queue: string[] = [];
    let flush = 0;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const slug = (e.target as HTMLElement).dataset.slug!;
          window.clearTimeout(timers.get(e.target));
          timers.delete(e.target);
          if (!e.isIntersecting || seen.has(slug)) continue;
          timers.set(e.target, window.setTimeout(() => {
            seen.add(slug);
            queue.push(slug);
            window.clearTimeout(flush);
            flush = window.setTimeout(() => (markShown(queue), (queue = [])), 1500);
          }, 1000));
        }
      },
      { threshold: 0.6 },
    );
    return { io, stop: () => (io.disconnect(), timers.forEach((t) => window.clearTimeout(t))) };
  }, [source, track]);
  useEffect(() => () => watcher?.stop(), [watcher]);
  const watch = useMemo(() => (el: Element | null) => void (el && watcher?.io.observe(el)), [watcher]);

  const lanes = useMemo(() => {
    const out = Array.from({ length: columns }, () => ({ h: 0, items: [] as RankItem[] }));
    if (!columns) return out;
    for (const item of items) {
      if (hidden[item.slug]) continue;
      const lane = out.reduce((a, b) => (b.h < a.h - 0.001 ? b : a));
      lane.items.push(item);
      lane.h += coverRatio(cardOf(item.slug)!) + 0.42; // 标题和作者约占列宽的 0.42
    }
    return out;
  }, [items, columns, hidden]);

  return (
    <div className="feed">
      <div className="lanes" ref={root}>
        {lanes.map((lane, i) => (
          <div className="lane" key={i}>
            {lane.items.map((item) => (
              <CardView key={item.slug} item={item} liked={Boolean(likes[item.slug])} onOpen={onOpen} watch={watch} />
            ))}
          </div>
        ))}
      </div>
      <div ref={sentinel} className="feed-end" role="status">
        {status === 'loading' && '正在加载…'}
        {status === 'error' && (
          <>
            加载失败，请检查网络。<button className="link" onClick={() => void more(run.current)}>重试</button>
          </>
        )}
        {status === 'done' && (items.length ? '已经到底了' : empty)}
      </div>
    </div>
  );
}
