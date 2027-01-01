import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { cardOf, cardText, loadCards, mediaUrl, type Card } from './data.ts';
import { useI18n, type Lang } from './i18n.ts';
import { Icon } from './icons.tsx';
import type { RankItem } from './rec.ts';
import { markShown, toggle, useStore } from './store.ts';

const PAGE = 24;
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Cover height / width, clamped between 1:2 and 4:3. Most paper figures are wide. */
export function coverRatio(card: Card, lang: Lang): number {
  const { cover } = cardText(card, lang);
  if (!cover) return [4 / 3, 5 / 4, 1][hash(card.slug) % 3];
  if (!cover.width || !cover.height) return 1; // in object storage without a size in the post
  return Math.min(4 / 3, Math.max(1 / 2, cover.height / cover.width));
}
export const postHref = (slug: string) => `?p=${encodeURIComponent(slug)}`;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const CJK = /[\u3000-\u9fff\uff00-\uffef]/;
export function TextCover({ text, area }: { text: string; area: string }) {
  const { area: name } = useI18n();
  const width = [...text].reduce((n, c) => n + (CJK.test(c) ? 2 : 1), 0);
  return (
    <div className="text-cover" data-area={area}>
      <span className="text-cover-area">{name(area)}</span>
      <p data-size={width > 110 ? 'xs' : width > 70 ? 's' : width > 36 ? 'm' : 'l'}>
        {/* Chinese has no spaces, so prefer line breaks after punctuation */}
        {CJK.test(text) ? text.split(/(?<=[\uff0c\u3002\uff1b\uff1a\u3001\uff01\uff1f])/).map((part, i) => <span key={i}>{part}</span>) : text}
      </p>
    </div>
  );
}

const CardView = memo(function CardView({ item, liked, onOpen, watch }: { item: RankItem; liked: boolean; onOpen: (i: RankItem) => void; watch: (el: Element | null) => void }) {
  const { t, lang } = useI18n();
  const card = cardOf(item.slug)!;
  const text = cardText(card, lang);
  const src = text.cover?.src;
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    onOpen(item);
  };
  const by = card.authors.length + (card.more ?? 0) > 1 ? t('etAl', { name: card.authors[0] }) : card.authors[0];
  return (
    <article className="card" ref={watch} data-slug={item.slug}>
      <a href={postHref(item.slug)} onClick={open} aria-label={text.title}>
        <div className="cover" style={{ aspectRatio: 1 / coverRatio(card, lang) }}>
          {src && !broken ? (
            <img src={mediaUrl(src, item.slug)} data-whole={!text.cover!.width || text.cover!.width > text.cover!.height! || undefined} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
          ) : (
            <TextCover text={text.tldr} area={item.area} />
          )}
          {text.video && <span className="play" role="img" aria-label={t('video')}><Icon name="play" fill />{text.video !== true && clock(text.video)}</span>}
          {card.placeholder && <span className="badge">{t('sample')}</span>}
        </div>
        <h3>{text.title}</h3>
      </a>
      <footer>
        <span className="by" title={card.source}>{by}</span>
        <button className="like" aria-pressed={liked} aria-label={t(liked ? 'unlike' : 'like')} onClick={() => toggle('likes', item)}>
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

/** Restarts whenever source changes. source is a generator, so ranking only runs as far as the reader scrolls. */
export function Feed({ source, onOpen, track, empty, quiet }: { source: () => Iterator<RankItem>; onOpen: (i: RankItem) => void; track?: boolean; empty: React.ReactNode; quiet?: boolean }) {
  const { t, lang } = useI18n();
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

  // Observe again after each batch: if the end is still in view, the next batch loads at once.
  useEffect(() => {
    if (status !== 'idle') return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && void more(run.current), { rootMargin: '1200px' });
    io.observe(sentinel.current!);
    return () => io.disconnect();
  }, [status, more]);

  // One second on screen counts as shown, so the next refresh can bring new papers.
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
      lane.h += coverRatio(cardOf(item.slug)!, lang) + 0.42; // title and byline take about 0.42 of the column width
    }
    return out;
  }, [items, columns, hidden, lang]);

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
      <div ref={sentinel} className={quiet && status === 'done' ? undefined : 'feed-end'} role="status">
        {status === 'loading' && t('loading')}
        {status === 'error' && (
          <>
            {t('loadFailed')}<button className="link" onClick={() => void more(run.current)}>{t('retry')}</button>
          </>
        )}
        {status === 'done' && !quiet && (items.length ? t('end') : empty)}
      </div>
    </div>
  );
}
