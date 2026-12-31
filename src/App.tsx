import { useCallback, useEffect, useMemo, useState } from 'react';
import { CHANNELS, RANGES, REPO, SITE, channelName, type RangeId } from './config.ts';
import { cardOf, loadCards, loadManifest, loadRank, type Manifest } from './data.ts';
import { Detail } from './Detail.tsx';
import { Feed, postHref } from './Feed.tsx';
import { Icon } from './icons.tsx';
import { recommend, type RankItem } from './rec.ts';
import { getState, reset, setInterests, useStore } from './store.ts';

type View = 'home' | 'saved';
interface Route { view: View; q: string; post: { day: string; slug: string } | null }

function parse(): Route {
  const u = new URLSearchParams(location.search);
  const m = /^(\d{4}-\d{2}-\d{2})\/([A-Za-z0-9][A-Za-z0-9._-]*)$/.exec(u.get('p') ?? '');
  return { view: u.get('view') === 'saved' ? 'saved' : 'home', q: u.get('q') ?? '', post: m ? { day: m[1], slug: m[2] } : null };
}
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
  try { localStorage.setItem(key, v); } catch { /* 隐私模式 */ }
};

function matches(item: RankItem, words: string[]): number {
  const c = cardOf(item.slug);
  if (!c) return 0;
  const strong = `${c.title}\n${item.tags.join('\n')}\n${channelName(item.channel)}\n${c.source}`.toLowerCase();
  const weak = `${c.summary}\n${c.authors.join('\n')}\n${c.venue ?? ''}\n${item.slug}`.toLowerCase();
  let score = 0;
  for (const w of words) {
    if (strong.includes(w)) score += 2;
    else if (weak.includes(w)) score += 1;
    else return 0;
  }
  return score;
}

function Interests({ onDone, first }: { onDone: () => void; first?: boolean }) {
  const [picked, setPicked] = useState(getState().profile.interests);
  const flip = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <section className="interests" aria-label="选择兴趣">
      <div>
        <h2>{first ? '先选几个感兴趣的方向' : '调整兴趣'}</h2>
        <p>推荐只在这台设备上计算，记录不会上传。</p>
      </div>
      <div className="chips">
        {CHANNELS.filter((c) => c.id !== 'other').map((c) => <button key={c.id} aria-pressed={picked.includes(c.id)} onClick={() => flip(c.id)}>{c.name}</button>)}
      </div>
      <div className="row">
        <button className="primary" onClick={() => (setInterests(picked), onDone())}>{picked.length || !first ? '完成' : '跳过，看全部'}</button>
        {!first && <button className="link" onClick={() => (reset(), setPicked([]), onDone())}>清空推荐记录</button>}
      </div>
    </section>
  );
}

export function App() {
  const store = useStore();
  const [route, setRoute] = useState(parse);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [failed, setFailed] = useState(false);
  const [range, setRange] = useState<RangeId>(() => saved('ari:range', RANGES.map((r) => r.id), 'month'));
  const [sort, setSort] = useState<'rec' | 'new'>(() => saved('ari:sort', ['rec', 'new'], 'rec'));
  const [channel, setChannel] = useState('all');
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
      r.post && postHref(r.post.day, r.post.slug).slice(1),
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

  // 时间范围以最新有内容的一天为准，所以当天还没更新时也有东西看。
  const newestDay = manifest?.days[0]?.[0];
  const days = useMemo(() => {
    if (!manifest || !newestDay) return [];
    const from = daysBefore(newestDay, RANGES.find((r) => r.id === range)!.days - 1);
    return manifest.days.map((d) => d[0]).filter((d) => d >= from);
  }, [manifest, newestDay, range]);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!manifest) return;
    let live = true;
    setItems(null);
    Promise.all(days.map(loadRank)).then((l) => live && (setItems(l.flat()), setFailed(false)), () => live && setFailed(true));
    return () => void (live = false);
  }, [manifest, days, attempt]);

  // 收藏和点赞可能不在当前时间范围内
  const [marked, setMarked] = useState<RankItem[] | null>(null);
  const [tab, setTab] = useState<'saves' | 'likes'>('saves');
  const marks = store[tab];
  useEffect(() => {
    if (route.view !== 'saved' || !manifest) return;
    let live = true;
    const known = new Set(manifest.days.map((d) => d[0]));
    const wanted = [...new Set(Object.values(marks).map((m) => m.day))].filter((d) => known.has(d));
    Promise.all(wanted.map(loadRank)).then(
      (l) => live && setMarked(l.flat().filter((i) => marks[i.slug]).sort((a, b) => marks[b.slug].at - marks[a.slug].at)),
      () => live && setFailed(true),
    );
    return () => void (live = false);
  }, [route.view, manifest, marks]);

  // 弹层：可能从链接直接打开
  const postKey = route.post && `${route.post.day}/${route.post.slug}`;
  useEffect(() => {
    if (!route.post) return setOpened(null);
    const { day, slug } = route.post;
    let live = true;
    const gone = () => {
      if (!live) return;
      setNote({ text: '这篇解读不存在，或已被移走' });
      go({ post: null }, true);
    };
    loadRank(day).then((l) => {
      const hit = l.find((i) => i.slug === slug);
      if (!hit) gone();
      else if (live) setOpened(hit);
    }, gone);
    return () => void (live = false);
  }, [postKey, go]);

  // depth 是从列表页起连续打开的弹层数，关闭时一次退回列表；从链接直接进来的没有列表可退，depth 为 0。
  const open = useCallback((i: RankItem) => {
    const depth: number = history.state?.depth ?? 0;
    go({ post: { day: i.day, slug: i.slug } }, false, parse().post && !depth ? 0 : depth + 1);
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
    setChannel('all');
    go({ q: q.trim(), view: 'home', post: null });
    window.scrollTo(0, 0);
  }, [go]);
  const refresh = () => {
    setRound((r) => r + 1);
    window.scrollTo(0, 0);
  };

  const present = useMemo(() => new Set(items?.map((i) => i.channel)), [items]);
  const inChannel = useMemo(() => items?.filter((i) => channel === 'all' || i.channel === channel) ?? [], [items, channel]);

  // 搜索要先读完范围内的卡片
  const [found, setFound] = useState<RankItem[] | null>(null);
  useEffect(() => {
    if (!route.q || !items) return;
    let live = true;
    setFound(null);
    const words = route.q.toLowerCase().split(/[\s#]+/).filter(Boolean);
    loadCards(days).then(() => {
      if (!live) return;
      const hits = inChannel.map((item) => ({ item, s: matches(item, words) })).filter((h) => h.s > 0);
      setFound(hits.sort((a, b) => b.s - a.s || b.item.minute - a.item.minute).map((h) => h.item));
    }, () => live && setFailed(true));
    return () => void (live = false);
  }, [route.q, items, inChannel, days]);

  // 只在换范围、频道或手动刷新时重排；点赞后不会让眼前的卡片跳动。
  const source = useMemo(() => {
    if (route.view === 'saved') return () => (marked ?? [])[Symbol.iterator]();
    if (route.q) return () => (found ?? [])[Symbol.iterator]();
    if (sort === 'new') return () => [...inChannel].sort((a, b) => b.minute - a.minute)[Symbol.iterator]();
    return () => {
      const s = getState();
      const newest = Math.max(...inChannel.map((i) => i.minute));
      return recommend(s.profile, inChannel.filter((i) => !s.hidden[i.slug]), { newest, days: RANGES.find((r) => r.id === range)!.days, shown: s.shown, opened: new Set(Object.keys(s.opened)) });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.view, route.q, sort, inChannel, found, marked, round]);

  const ready = route.view === 'saved' ? marked !== null : route.q ? found !== null : items !== null;
  const todayLabel = newestDay && newestDay !== localToday() ? '最新一天' : '今天';
  const total = items?.length ?? 0;

  const sideLinks = (
    <>
      <button aria-current={route.view === 'home' && !tuning ? 'page' : undefined} onClick={() => { setInput(''); setTuning(false); go({ view: 'home', q: '', post: null }); window.scrollTo(0, 0); }}><Icon name="home" />发现</button>
      <button aria-current={route.view === 'saved' ? 'page' : undefined} onClick={() => { setTuning(false); go({ view: 'saved', q: '', post: null }); window.scrollTo(0, 0); }}><Icon name="star" />收藏</button>
      <button aria-pressed={tuning} onClick={() => { setTuning((t) => !t); if (route.view !== 'home') go({ view: 'home' }); window.scrollTo(0, 0); }}><Icon name="tune" />兴趣</button>
    </>
  );

  return (
    <>
      <header className="top">
        <a className="brand" href="./" aria-label={SITE}><img src="./favicon.svg" alt="" width="28" height="28" /><span>{SITE}</span></a>
        <form role="search" onSubmit={(e) => { e.preventDefault(); search(input); }}>
          <input id="search" type="search" value={input} onChange={(e) => { setInput(e.target.value); if (!e.target.value && route.q) search(''); }} placeholder="搜索论文、作者或标签" aria-label="搜索" enterKeyHint="search" />
          <button aria-label="搜索"><Icon name="search" /></button>
        </form>
        <a className="repo" href={REPO} target="_blank" rel="noopener noreferrer"><Icon name="code" /><span>GitHub</span></a>
      </header>
      <nav className="side" aria-label="主导航">{sideLinks}</nav>
      <main>
        {route.view === 'home' && (
          <>
            {(tuning || (!store.onboarded && !route.q && items)) && <Interests first={!tuning} onDone={() => { setTuning(false); refresh(); }} />}
            <div className="channels" role="group" aria-label="频道">
              <button aria-pressed={channel === 'all'} onClick={() => setChannel('all')}>全部</button>
              {CHANNELS.filter((c) => present.has(c.id)).map((c) => <button key={c.id} aria-pressed={channel === c.id} onClick={() => setChannel(c.id)}>{c.name}</button>)}
            </div>
            <div className="filters">
              <div className="segment" role="group" aria-label="时间范围">
                {RANGES.map((r) => <button key={r.id} aria-pressed={range === r.id} onClick={() => { setRange(r.id); remember('ari:range', r.id); }}>{r.id === 'day' ? todayLabel : r.name}</button>)}
              </div>
              {!route.q && (
                <div className="segment" role="group" aria-label="排序">
                  <button aria-pressed={sort === 'rec'} onClick={() => { setSort('rec'); remember('ari:sort', 'rec'); }}>为你推荐</button>
                  <button aria-pressed={sort === 'new'} onClick={() => { setSort('new'); remember('ari:sort', 'new'); }}>最新</button>
                </div>
              )}
              <span className="total">{items && (route.q ? found && `找到 ${found.length} 篇` : `${(channel === 'all' ? total : inChannel.length).toLocaleString()} 篇`)}</span>
              {!route.q && sort === 'rec' && <button className="refresh" onClick={refresh}><Icon name="refresh" />换一批</button>}
            </div>
          </>
        )}
        {route.view === 'saved' && (
          <div className="filters">
            <div className="segment" role="group" aria-label="收藏类型">
              <button aria-pressed={tab === 'saves'} onClick={() => setTab('saves')}>收藏</button>
              <button aria-pressed={tab === 'likes'} onClick={() => setTab('likes')}>点赞</button>
            </div>
            <span className="total">只保存在这台设备上</span>
          </div>
        )}
        {failed && !ready ? (
          <div className="feed-end">加载失败，请检查网络。<button className="link" onClick={() => (manifest ? setAttempt((a) => a + 1) : boot())}>重试</button></div>
        ) : ready ? (
          <Feed
            source={source}
            onOpen={open}
            track={route.view === 'home' && !route.q}
            empty={
              route.view === 'saved' ? (tab === 'saves' ? '还没有收藏。打开一篇论文，点“收藏”就会出现在这里。' : '还没有点赞的论文。')
              : route.q ? <>没有找到“{route.q}”。{range !== 'month' && <button className="link" onClick={() => setRange('month')}>在本月里搜索</button>}</>
              : '这个范围内还没有论文。'
            }
          />
        ) : (
          <div className="feed-end" role="status">正在加载…</div>
        )}
      </main>
      <nav className="bottom" aria-label="主导航">{sideLinks}</nav>
      {opened && <Detail item={opened} pool={items ?? []} onClose={close} onOpen={open} onTag={search} toast={toast} />}
      {note && (
        <div className="toast" role="status" popover="manual" key={note.text} ref={(el) => el?.showPopover()}>
          {note.text}
          {note.undo && <button onClick={() => { note.undo!(); setNote(null); }}>撤销</button>}
        </div>
      )}
    </>
  );
}
