import { useCallback, useEffect, useMemo, useState } from 'react';
import { AREAS, RANGES, REPO, SITE, type RangeId } from './config.ts';
import { cardOf, findItem, loadCards, loadManifest, loadRank, type Manifest } from './data.ts';
import { Detail } from './Detail.tsx';
import { Feed, postHref } from './Feed.tsx';
import { Papers } from './Papers.tsx';
import { words } from './search.ts';
import { LANGS, LOCALES, setLang, useI18n } from './i18n.ts';
import { Icon } from './icons.tsx';
import { recommend, type RankItem } from './rec.ts';
import { getState, renamed, reset, setInterests, useStore } from './store.ts';

type View = 'home' | 'saved';
interface Route { view: View; q: string; post: string | null }

function parse(): Route {
  const u = new URLSearchParams(location.search);
  const m = /^(?:\d{4}-\d{2}-\d{2}\/)?([A-Za-z0-9][A-Za-z0-9._-]*)$/.exec(u.get('p') ?? ''); // early links had a date in front
  return { view: u.get('view') === 'saved' ? 'saved' : 'home', q: u.get('q') ?? '', post: m ? m[1] : null };
}
const GRACE = 4;
const daysBefore = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const saved = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
  try {
    const v = localStorage.getItem(key) as T;
    return allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
};
const remember = (key: string, v: string) => {
  try { localStorage.setItem(key, v); } catch { /* private mode */ }
};

function matches(item: RankItem, terms: string[]): number {
  const c = cardOf(item.slug);
  if (!c) return 0;
  // Match every language the card has, whichever one is on screen.
  const texts = [c, ...Object.values(c.i18n ?? {})];
  const names = LANGS.map((l) => (LOCALES[l].areaNames as Record<string, string>)[item.area]);
  const strong = [c.source, ...names, ...item.tags, ...texts.flatMap((x) => [x.title, ...(x.tags ?? [])])].join('\n').toLowerCase();
  const weak = `${texts.map((x) => x.tldr).join('\n')}\n${c.authors.join('\n')}\n${c.venue ?? ''}\n${item.slug}`.toLowerCase();
  let score = 0;
  for (const w of terms) {
    if (strong.includes(w)) score += 2;
    else if (weak.includes(w)) score += 1;
    else return 0;
  }
  return score;
}

function Interests({ onDone, first }: { onDone: () => void; first?: boolean }) {
  const { t, area } = useI18n();
  const [picked, setPicked] = useState(getState().profile.interests);
  const flip = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <section className="interests" aria-label={t('chooseInterests')}>
      <div>
        <h2>{t(first ? 'pickFirst' : 'adjust')}</h2>
        <p>{t('privacy')}</p>
      </div>
      <div className="chips">
        {AREAS.filter((c) => c !== 'other').map((c) => <button key={c} aria-pressed={picked.includes(c)} onClick={() => flip(c)}>{area(c)}</button>)}
      </div>
      <div className="row">
        <button className="primary" onClick={() => (setInterests(picked), onDone())}>{t(picked.length || !first ? 'done' : 'skip')}</button>
        {!first && <button className="link" onClick={() => (reset(), setPicked([]), onDone())}>{t('clear')}</button>}
      </div>
    </section>
  );
}

export function App() {
  const { t, lang, area: areaName } = useI18n();
  const store = useStore();
  const [route, setRoute] = useState(parse);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<RangeId | null>(null);
  const [remembered] = useState<RangeId>(() => saved('ari:range', RANGES.map((r) => r.id), 'month'));
  const [sort, setSort] = useState<'rec' | 'new'>(() => saved('ari:sort', ['rec', 'new'], 'rec'));
  const [area, setArea] = useState('all');
  const [items, setItems] = useState<RankItem[] | null>(null);
  const [opened, setOpened] = useState<RankItem | null>(null);
  const [tuning, setTuning] = useState(false);
  const [round, setRound] = useState(0);
  const [note, setNote] = useState<{ text: string; undo?: () => void } | null>(null);
  const [input, setInput] = useState(route.q);

  const boot = useCallback(() => {
    setFailed(false);
    loadManifest().then(setManifest, () => setFailed(true));
  }, []);
  useEffect(boot, [boot]);

  const go = useCallback((next: Partial<Route>, replace = false, depth = 0) => {
    const r = { ...parse(), ...next };
    const parts = [
      r.view === 'saved' && 'view=saved',
      r.q && `q=${encodeURIComponent(r.q)}`,
      r.post && postHref(r.post).slice(1),
    ].filter(Boolean);
    history[replace ? 'replaceState' : 'pushState']({ depth }, '', parts.length ? `?${parts.join('&')}` : location.pathname);
    setRoute(r);
  }, []);
  useEffect(() => {
    const back = () => {
      const r = parse();
      setRoute(r);
      setInput(r.q);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  // Ranges go by when a paper was first made public. They end today, or on the newest day with papers
  // if that is at most GRACE days old, so weekends and mornings before today's batch are not empty.
  const today = localToday();
  // Search also covers the index, which can be newer than the newest post.
  const newestDay = [manifest?.days[0]?.[0] ?? '', (route.q && manifest?.papers[0]) || ''].sort()[1];
  const end = newestDay >= daysBefore(today, GRACE) ? newestDay : today;
  const startOf = useCallback((id: RangeId) => {
    const { days: n } = RANGES.find((r) => r.id === id)!;
    return n === Infinity ? '' : daysBefore(end, n - 1);
  }, [end]);
  const inRange = useCallback((id: RangeId) => manifest?.days.map((d) => d[0]).filter((d) => d >= startOf(id)) ?? [], [manifest, startOf]);
  // Until the reader picks a range, an empty one gives way to every paper.
  const range = picked ?? (inRange(remembered).length ? remembered : 'all');
  const days = useMemo(() => inRange(range), [inRange, range]);
  const from = startOf(range);
  const paperDays = useMemo(() => manifest?.papers.filter((d) => d >= from) ?? [], [manifest, from]);
  const [unwritten, setUnwritten] = useState<number | null>(null); // papers found in the index; null while searching
  // Areas are only known for posts, so a search narrowed to one area leaves the index out.
  const searchIndex = route.view === 'home' && route.q !== '' && area === 'all' && paperDays.length > 0;

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!manifest) return;
    let live = true;
    setItems(null);
    Promise.all(days.map(loadRank)).then((l) => live && (setItems(l.flat()), setFailed(false)), () => live && setFailed(true));
    return () => void (live = false);
  }, [manifest, days, attempt]);

  // Saves and likes can fall outside the current range
  const [marked, setMarked] = useState<RankItem[] | null>(null);
  const [tab, setTab] = useState<'saves' | 'likes'>('saves');
  const marks = store[tab];
  useEffect(() => {
    if (route.view !== 'saved' || !manifest) return;
    let live = true;
    const known = new Set(manifest.days.map((d) => d[0]));
    const wanted = [...new Set(Object.values(marks).map((m) => m.day))].filter((d) => known.has(d));
    // The shard is a hint: papers move from day to month shards, and an id can become an alias.
    const load = async () => {
      await Promise.all(wanted.map(loadRank));
      const slugs = Object.keys(marks).sort((a, b) => marks[b].at - marks[a].at);
      const found = await Promise.all(slugs.map((s) => findItem(s).catch(() => null)));
      found.forEach((i, n) => i && i.slug !== slugs[n] && renamed(slugs[n], i));
      return [...new Set(found.filter((i) => i !== null))];
    };
    load().then(
      (l) => live && setMarked(l),
      () => live && setFailed(true),
    );
    return () => void (live = false);
  }, [route.view, manifest, marks]);

  // The overlay can also be opened straight from a link
  useEffect(() => {
    if (!route.post) return setOpened(null);
    if (!manifest) return;
    const slug = route.post;
    let live = true;
    const gone = () => {
      if (!live) return;
      setNote({ text: 'gone' });
      go({ post: null }, true);
    };
    findItem(slug).then((hit) => {
      if (!hit) return gone();
      if (!live) return;
      if (hit.slug !== slug) {
        renamed(slug, hit);
        go({ post: hit.slug }, true, history.state?.depth ?? 0);
      }
      setOpened(hit);
    }, gone);
    return () => void (live = false);
  }, [route.post, manifest, go]);

  // depth counts overlays opened in a row from the feed, so closing returns to the feed in one step.
  // It is 0 when the visit started on a post link, because there is no feed entry to go back to.
  const open = useCallback((i: RankItem) => {
    const depth: number = history.state?.depth ?? 0;
    go({ post: i.slug }, false, parse().post && !depth ? 0 : depth + 1);
  }, [go]);
  const close = useCallback(() => {
    const depth: number = history.state?.depth ?? 0;
    if (depth) history.go(-depth);
    else go({ post: null }, true);
  }, [go]);
  const toast = useCallback((text: string, undo?: () => void) => setNote({ text, undo }), []);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 5000);
    return () => window.clearTimeout(t);
  }, [note]);

  const search = useCallback((q: string) => {
    setInput(q);
    setArea('all');
    go({ q: q.trim(), view: 'home', post: null });
    window.scrollTo(0, 0);
  }, [go]);
  const refresh = () => {
    setRound((r) => r + 1);
    window.scrollTo(0, 0);
  };

  const present = useMemo(() => new Set(items?.map((i) => i.area)), [items]);
  const inArea = useMemo(() => items?.filter((i) => area === 'all' || i.area === area) ?? [], [items, area]);

  // Search needs every card in the range
  const [found, setFound] = useState<RankItem[] | null>(null);
  useEffect(() => {
    if (!route.q || !items) return;
    let live = true;
    setFound(null);
    const terms = words(route.q);
    loadCards(days).then(() => {
      if (!live) return;
      const hits = inArea.map((item) => ({ item, s: matches(item, terms) })).filter((h) => h.s > 0);
      setFound(hits.sort((a, b) => b.s - a.s || b.item.minute - a.item.minute).map((h) => h.item));
    }, () => live && setFailed(true));
    return () => void (live = false);
  }, [route.q, items, inArea, days]);

  // Re-rank only on a new range, area or manual refresh, so a like never moves the cards on screen.
  const source = useMemo(() => {
    if (route.view === 'saved') return () => (marked ?? [])[Symbol.iterator]();
    if (route.q) return () => (found ?? [])[Symbol.iterator]();
    if (sort === 'new') return () => [...inArea].sort((a, b) => b.minute - a.minute)[Symbol.iterator]();
    return () => {
      const s = getState();
      const newest = Math.max(...inArea.map((i) => i.minute));
      return recommend(s.profile, inArea.filter((i) => !s.hidden[i.slug]), { newest, days: RANGES.find((r) => r.id === range)!.days, shown: s.shown, opened: new Set(Object.keys(s.opened)) });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.view, route.q, sort, inArea, found, marked, round]);

  const ready = route.view === 'saved' ? marked !== null : route.q ? found !== null : items !== null;
  const todayLabel = end !== today ? t('latestDay') : t('day');

  const sideLinks = (
    <>
      <button aria-current={route.view === 'home' && !tuning ? 'page' : undefined} onClick={() => { setInput(''); setTuning(false); go({ view: 'home', q: '', post: null }); window.scrollTo(0, 0); }}><Icon name="home" />{t('discover')}</button>
      <button aria-current={route.view === 'saved' ? 'page' : undefined} onClick={() => { setTuning(false); go({ view: 'saved', q: '', post: null }); window.scrollTo(0, 0); }}><Icon name="star" />{t('saved')}</button>
      <button aria-pressed={tuning} onClick={() => { setTuning((t) => !t); if (route.view !== 'home') go({ view: 'home' }); window.scrollTo(0, 0); }}><Icon name="tune" />{t('interests')}</button>
    </>
  );

  return (
    <>
      <header className="top">
        <a className="brand" href="./" aria-label={SITE}><img src="./favicon.svg" alt="" width="28" height="28" /><span>{SITE}</span></a>
        <form role="search" onSubmit={(e) => { e.preventDefault(); search(input); }}>
          <input id="search" type="search" value={input} onChange={(e) => { setInput(e.target.value); if (!e.target.value && route.q) search(''); }} placeholder={t('searchPlaceholder')} aria-label={t('search')} enterKeyHint="search" />
          <button aria-label={t('search')}><Icon name="search" /></button>
        </form>
        <div className="segment lang" role="group" aria-label={t('language')}>
          {LANGS.map((l) => <button key={l} lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{LOCALES[l].langName}</button>)}
        </div>
        <a className="repo" href={REPO} target="_blank" rel="noopener noreferrer"><Icon name="code" /><span>GitHub</span></a>
      </header>
      <nav className="side" aria-label={t('main')}>{sideLinks}</nav>
      <main>
        {route.view === 'home' && (
          <>
            {(tuning || (!store.onboarded && !route.q && items)) && <Interests first={!tuning} onDone={() => { setTuning(false); refresh(); }} />}
            <div className="areas" role="group" aria-label={t('areas')}>
              <button aria-pressed={area === 'all'} onClick={() => setArea('all')}>{t('all')}</button>
              {AREAS.filter((c) => present.has(c)).map((c) => <button key={c} aria-pressed={area === c} onClick={() => setArea(c)}>{areaName(c)}</button>)}
            </div>
            <div className="filters">
              <div className="segment" role="group" aria-label={t('range')}>
                {RANGES.map((r) => <button key={r.id} aria-pressed={range === r.id} onClick={() => { setPicked(r.id); remember('ari:range', r.id); }}>{r.id === 'day' ? todayLabel : t(r.id)}</button>)}
              </div>
              {!route.q && (
                <div className="segment" role="group" aria-label={t('sort')}>
                  <button aria-pressed={sort === 'rec'} onClick={() => { setSort('rec'); remember('ari:sort', 'rec'); }}>{t('forYou')}</button>
                  <button aria-pressed={sort === 'new'} onClick={() => { setSort('new'); remember('ari:sort', 'new'); }}>{t('newest')}</button>
                </div>
              )}
              <span className="total">{items && (route.q ? found && (!searchIndex || unwritten !== null) && t('found', { n: (found.length + (searchIndex ? unwritten! : 0)).toLocaleString() }) : (inArea.length === 1 ? t('onePaper') : t('paperCount', { n: inArea.length.toLocaleString() })))}</span>
              {!route.q && sort === 'rec' && <button className="refresh" onClick={refresh}><Icon name="refresh" />{t('refresh')}</button>}
            </div>
          </>
        )}
        {route.view === 'saved' && (
          <div className="filters">
            <div className="segment" role="group" aria-label={t('savedOrLiked')}>
              <button aria-pressed={tab === 'saves'} onClick={() => setTab('saves')}>{t('saved')}</button>
              <button aria-pressed={tab === 'likes'} onClick={() => setTab('likes')}>{t('liked')}</button>
            </div>
            <span className="total">{t('deviceOnly')}</span>
          </div>
        )}
        {failed && !ready ? (
          <div className="feed-end">{t('loadFailed')}<button className="link" onClick={() => (manifest ? setAttempt((a) => a + 1) : boot())}>{t('retry')}</button></div>
        ) : ready ? (
          <Feed
            source={source}
            onOpen={open}
            track={route.view === 'home' && !route.q}
            quiet={searchIndex && unwritten !== 0}
            empty={
              route.view === 'saved' ? t(tab === 'saves' ? 'noSaved' : 'noLiked')
              : route.q ? <>{t('noResults', { q: route.q })}{range !== 'all' && <button className="link" onClick={() => setPicked('all')}>{t('searchAll')}</button>}</>
              : <>{t('noPapers')}{range !== 'all' && <button className="link" onClick={() => setPicked('all')}>{t('showAll')}</button>}</>
            }
          />
        ) : (
          <div className="feed-end" role="status">{t('loading')}</div>
        )}
        {searchIndex && ready && <Papers key={`${route.q}|${range}`} q={route.q} days={paperDays} from={from} onCount={setUnwritten} />}
      </main>
      <nav className="bottom" aria-label={t('main')}>{sideLinks}</nav>
      {opened && <Detail item={opened} pool={items ?? []} onClose={close} onOpen={open} onTag={search} toast={toast} />}
      {note && (
        <div className="toast" role="status" popover="manual" key={note.text} ref={(el) => el?.showPopover()}>
          {note.text === 'gone' ? t('gone') : note.text}
          {note.undo && <button onClick={() => { note.undo!(); setNote(null); }}>{t('undo')}</button>}
        </div>
      )}
    </>
  );
}
