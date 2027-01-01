import { useEffect, useMemo, useState } from 'react';
import { loadAbstract, loadPapers } from './data.ts';
import { useI18n } from './i18n.ts';
import { searchPapers, type Paper } from './search.ts';

const STEP = 31; // days of the index loaded at a time, newest first
const PAGE = 30;
type Render = (text: string) => string;

/** Titles and abstracts can hold LaTeX. The maths code is only loaded when one on screen does. */
function Tex({ text, render }: { text: string; render: Render | null }) {
  return render && text.includes('$') ? <span className="tex" dangerouslySetInnerHTML={{ __html: render(text) }} /> : <>{text}</>;
}

function Row({ paper, render }: { paper: Paper; render: Render | null }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [abstract, setAbstract] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => {
    setFailed(false);
    loadAbstract(paper).then(setAbstract, () => setFailed(true));
  };
  const { authors } = paper;
  return (
    <li>
      <details onToggle={(e) => { setOpen(e.currentTarget.open); if (e.currentTarget.open && abstract === null) load(); }}>
        <summary>
          <strong lang="en"><Tex text={paper.title} render={render} /></strong>
          <span>{authors.length > 3 ? t('moreAuthors', { names: authors.slice(0, 3).join(t('listJoin')), n: authors.length - 3, total: authors.length }) : authors.join(t('listJoin'))} · {paper.date} · {paper.categories[0]}</span>
        </summary>
        {open && (
          <div className="paper-body">
            {failed ? <p>{t('loadFailed')}<button className="link" onClick={load}>{t('retry')}</button></p>
              : abstract === null ? <p role="status">{t('loading')}</p>
              : <p lang="en"><Tex text={abstract} render={render} /></p>}
            <nav className="links" aria-label={t('links')}><a href={paper.url} target="_blank" rel="noopener noreferrer">{t('readOriginal')}</a></nav>
          </div>
        )}
      </details>
    </li>
  );
}

/** Search results from the index. days: index days in the range, newest first; from: first public day in the range. */
export function Papers({ q, days, from, onCount }: { q: string; days: string[]; from: string; onCount: (n: number | null) => void }) {
  const { t } = useI18n();
  const [steps, setSteps] = useState(1);
  const [shown, setShown] = useState(PAGE);
  const [papers, setPapers] = useState<Paper[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [render, setRender] = useState<Render | null>(null);
  const loaded = useMemo(() => days.slice(0, steps * STEP), [days, steps]);
  useEffect(() => {
    let live = true;
    setFailed(false);
    Promise.all(loaded.map(loadPapers)).then((l) => live && setPapers(l.flat()), () => live && setFailed(true));
    return () => void (live = false);
  }, [loaded, attempt]);
  const hits = useMemo(() => papers && searchPapers(papers, q, from), [papers, q, from]);
  useEffect(() => {
    onCount(hits && hits.length);
    return () => onCount(null);
  }, [hits, onCount]);
  useEffect(() => {
    if (hits?.length && !render) import('./markdown.ts').then((m) => setRender(() => m.renderPlain), () => {});
  }, [hits, render]);

  const older = days.length > loaded.length;
  if (failed) return <div className="feed-end">{t('loadFailed')}<button className="link" onClick={() => setAttempt((n) => n + 1)}>{t('retry')}</button></div>;
  if (!hits) return <div className="feed-end" role="status">{t('loading')}</div>;
  if (!hits.length && !older) return null;
  return (
    <section className="papers">
      <h2>{t('unwritten')}</h2>
      <p>{t('unwrittenNote')}</p>
      <ul>{hits.slice(0, shown).map((p) => <Row key={p.id} paper={p} render={render} />)}</ul>
      <div className="papers-more">
        {hits.length > shown ? <button className="link" onClick={() => setShown((n) => n + PAGE)}>{t('showMore', { n: hits.length - shown })}</button>
          : older && <button className="link" onClick={() => setSteps((n) => n + 1)}>{t('searchOlder', { date: loaded[loaded.length - 1] })}</button>}
      </div>
    </section>
  );
}
