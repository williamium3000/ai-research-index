import { useEffect, useRef, useState } from 'react';
import { REPO, SITE } from './config.ts';
import { cardOf, cardText, loadCards, loadPost, mediaUrl, type Post } from './data.ts';
import { CJK, TextCover, postHref } from './Feed.tsx';
import { useI18n } from './i18n.ts';
import { Icon } from './icons.tsx';
import { similar, type RankItem } from './rec.ts';
import { markOpened, markRead, toggle, useStore } from './store.ts';

const READ_AFTER = 30_000;
const http = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);

function Gallery({ post, item, onAllBroken }: { post: Post; item: RankItem; onAllBroken: () => void }) {
  const { t } = useI18n();
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [broken, setBroken] = useState<string[]>([]);
  const images = post.images.filter((i) => !broken.includes(i.src));
  useEffect(() => {
    if (!images.length) onAllBroken();
  }, [images.length, onAllBroken]);
  const go = (n: number) => track.current?.scrollTo({ left: n * track.current.clientWidth, behavior: 'smooth' });
  return (
    <div className="gallery">
      <div className="track" ref={track} tabIndex={images.length > 1 ? 0 : undefined} role="group" aria-label={t('figures')} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {images.map((im) => (
          <figure key={im.src}>
            <img src={mediaUrl(im.src, item.slug)} width={im.width} height={im.height} alt={im.caption ?? ''} referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, im.src])} />
          </figure>
        ))}
      </div>
      {(images[at]?.caption || http(images[at]?.from)) && (
        <p className="caption">
          {images[at].caption}
          {http(images[at].from) && <> <a href={images[at].from} target="_blank" rel="noreferrer">{t('imageSource')}</a></>}
          {http(images[at].license) && <> <a href={images[at].license} target="_blank" rel="noreferrer">{t('imageLicense')}</a></>}
        </p>
      )}
      {images.length > 1 && (
        <>
          <span className="count">{at + 1}/{images.length}</span>
          {at > 0 && <button className="nav prev" aria-label={t('previous')} onClick={() => go(at - 1)}><Icon name="left" /></button>}
          {at < images.length - 1 && <button className="nav next" aria-label={t('next')} onClick={() => go(at + 1)}><Icon name="right" /></button>}
        </>
      )}
    </div>
  );
}

function Similar({ item, pool, onOpen }: { item: RankItem; pool: RankItem[]; onOpen: (i: RankItem) => void }) {
  const { t, lang } = useI18n();
  const [list, setList] = useState<RankItem[]>([]);
  useEffect(() => {
    let live = true;
    const found = similar(item, pool, 4);
    loadCards(found.map((i) => i.day)).then(() => live && setList(found.filter((i) => cardOf(i.slug))), () => {});
    return () => void (live = false);
  }, [item, pool]);
  if (!list.length) return null;
  return (
    <section className="similar">
      <h2>{t('similar')}</h2>
      <ul>
        {list.map((i) => {
          const c = cardOf(i.slug)!;
          return (
            <li key={i.slug}>
              <a href={postHref(i.slug)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onOpen(i); }}>
                <strong>{cardText(c, lang).title}</strong>
                <span>{c.source}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Detail({ item, pool, onClose, onOpen, onTag, toast }: {
  item: RankItem;
  pool: RankItem[];
  onClose: () => void;
  onOpen: (i: RankItem) => void;
  onTag: (tag: string) => void;
  toast: (text: string, undo?: () => void) => void;
}) {
  const { t, lang, area } = useI18n();
  const { likes, saves } = useStore();
  const [post, setPost] = useState<Post | null>(null);
  const [html, setHtml] = useState('');
  const [abstract, setAbstract] = useState('');
  const [failed, setFailed] = useState(false);
  const [noImages, setNoImages] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const { day, slug } = item;

  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    scroller.current?.focus();
    document.documentElement.classList.add('locked');
    return () => {
      document.documentElement.classList.remove('locked');
      d.close();
    };
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
    setPost(null);
  }, [day, slug]);

  // Switching language keeps the current text on screen until the other version is ready.
  useEffect(() => {
    let live = true;
    setFailed(false);
    setNoImages(false);
    // The card says which languages the post has.
    Promise.all([loadCards([day]).then(() => loadPost(slug, lang)), import('./markdown.ts')]).then(
      ([p, m]) => {
        if (!live) return;
        setPost(p);
        setHtml(m.render(p.body, slug));
        setAbstract(m.renderPlain(p.abstract ?? ''));
        document.title = `${p.title} · ${SITE}`;
      },
      () => live && (setPost(null), setFailed(true)),
    );
    return () => {
      live = false;
      document.title = SITE;
    };
  }, [day, slug, lang, attempt]);

  useEffect(() => {
    markOpened(item);
    // Only count time while the page is visible
    let ms = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') ms += 1000;
      if (ms >= READ_AFTER) {
        markRead(item);
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [item]);

  const share = async () => {
    const url = new URL(postHref(slug) + (lang === 'en' ? '' : `&lang=${lang}`), location.href).href;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: post?.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(t('copied'));
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(t('copyFailed'));
    }
  };
  const hide = () => {
    toggle('hidden', item);
    onClose();
    toast(t('less'), () => toggle('hidden', item));
  };

  const s = post?.source;
  const report = `${REPO}/issues/new?title=${encodeURIComponent(`Error in post: ${post?.title ?? slug}`)}&body=${encodeURIComponent(`Post: ${slug}\nSource: ${s?.url ?? ''}\n\nWhat is wrong:\n`)}`;
  const links = post
    ? ([[t('paper'), s!.url], ['PDF', post.paper?.pdf], [t('code'), post.paper?.code], [t('project'), post.paper?.project]] as const).filter(([, u]) => http(u))
    : [];
  const pictures = post && post.images.length > 0 && !noImages;

  return (
    <dialog ref={dialog} className="detail" aria-label={post?.title ?? t('postLabel')} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === dialog.current && onClose()}>
      <button className="close" onClick={onClose} aria-label={t('close')}><Icon name="close" /></button>
      <div className="sheet" ref={scroller} tabIndex={-1} autoFocus>
        <div className="media">
          {pictures && <Gallery key={slug} post={post} item={item} onAllBroken={() => setNoImages(true)} />}
          {post && !pictures && <TextCover text={post.tldr} area={item.area} />}
        </div>
        <div className="content">
          {failed && (
            <div className="feed-end">
              {t('openFailed')}<button className="link" onClick={() => setAttempt((n) => n + 1)}>{t('retry')}</button>
            </div>
          )}
          {!post && !failed && <div className="feed-end" role="status">{t('loading')}</div>}
          {post && s && (
            <>
              <header>
                <h1>{post.title}</h1>
                <p className="original" lang="en">{s.title}</p>
                <p className="authors">{s.authors.length > 6 ? t('moreAuthors', { names: s.authors.slice(0, 6).join(t('listJoin')), n: s.authors.length - 6, total: s.authors.length }) : s.authors.join(t('listJoin'))}</p>
                <p className="facts">
                  {[post.paper?.venue, post.paper?.affiliations?.slice(0, 3).join(t('listJoin')), t('published', { date: post.date }), s.updated && s.updated !== post.date && t('updated', { date: s.updated }) + (s.version ? ` (v${s.version})` : '')].filter(Boolean).join(' · ')}
                </p>
                <nav className="links" aria-label={t('links')}>
                  {links.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer">{name}</a>)}
                </nav>
              </header>
              {pictures && <p className="tldr">{post.tldr}</p>}
              {post.abstract && (
                <details className="abstract">
                  <summary>{t('abstract')}</summary>
                  <div lang={CJK.test(post.abstract) ? undefined : 'en'} dangerouslySetInnerHTML={{ __html: abstract }} />
                </details>
              )}
              {lang !== 'en' && (post.lang ?? 'en') === 'en' && <p className="untranslated">{t('untranslated')}</p>}
              {post.body ? <div className="prose" lang={post.lang ?? 'en'} dangerouslySetInnerHTML={{ __html: html }} /> : <p className="pending">{t('pending')}</p>}
              <div className="tags">
                <button onClick={() => onTag(area(item.area))}>{area(item.area)}</button>
                {post.tags?.map((t) => <button key={t} onClick={() => onTag(t)}>#{t}</button>)}
              </div>
              <p className="origin">
                {t('origin', { model: post.generator?.model ? t('model', { name: post.generator.model }) : '' })}
                {post.placeholder && ` ${t('sampleNote')}`}{' '}
                <a href={report} target="_blank" rel="noopener noreferrer">{t('report')}</a>
              </p>
              <Similar item={item} pool={pool} onOpen={onOpen} />
            </>
          )}
        </div>
      </div>
      <div className="actions">
        <button aria-pressed={Boolean(likes[slug])} className="like" onClick={() => toggle('likes', item)}><Icon name="heart" fill={Boolean(likes[slug])} />{t('like')}</button>
        <button aria-pressed={Boolean(saves[slug])} className="save" onClick={() => toggle('saves', item)}><Icon name="star" fill={Boolean(saves[slug])} />{t('save')}</button>
        <button onClick={share}><Icon name="share" />{t('share')}</button>
        <button onClick={hide}><Icon name="hide" />{t('hide')}</button>
      </div>
    </dialog>
  );
}
