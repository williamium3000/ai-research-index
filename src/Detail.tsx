import { useEffect, useRef, useState } from 'react';
import { REPO, channelName } from './config.ts';
import { cardOf, loadCards, loadPost, mediaUrl, type Post } from './data.ts';
import { TextCover, postHref } from './Feed.tsx';
import { Icon } from './icons.tsx';
import { similar, type RankItem } from './rec.ts';
import { markOpened, markRead, toggle, useStore } from './store.ts';

const READ_AFTER = 30_000;
const http = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);

function Gallery({ post, item, onAllBroken }: { post: Post; item: RankItem; onAllBroken: () => void }) {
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
      <div className="track" ref={track} tabIndex={images.length > 1 ? 0 : undefined} role="group" aria-label="论文图片" onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {images.map((im) => (
          <figure key={im.src}>
            <img src={mediaUrl(im.src, item.day, item.slug)} width={im.width} height={im.height} alt={im.caption ?? ''} referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, im.src])} />
          </figure>
        ))}
      </div>
      {images[at]?.caption && <p className="caption">{images[at].caption}</p>}
      {images.length > 1 && (
        <>
          <span className="count">{at + 1}/{images.length}</span>
          {at > 0 && <button className="nav prev" aria-label="上一张" onClick={() => go(at - 1)}><Icon name="left" /></button>}
          {at < images.length - 1 && <button className="nav next" aria-label="下一张" onClick={() => go(at + 1)}><Icon name="right" /></button>}
        </>
      )}
    </div>
  );
}

function Similar({ item, pool, onOpen }: { item: RankItem; pool: RankItem[]; onOpen: (i: RankItem) => void }) {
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
      <h2>相似论文</h2>
      <ul>
        {list.map((i) => {
          const c = cardOf(i.slug)!;
          return (
            <li key={i.slug}>
              <a href={postHref(i.day, i.slug)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onOpen(i); }}>
                <strong>{c.title}</strong>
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
  const { likes, saves } = useStore();
  const [post, setPost] = useState<Post | null>(null);
  const [html, setHtml] = useState('');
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
    let live = true;
    setPost(null);
    setFailed(false);
    setNoImages(false);
    scroller.current?.scrollTo(0, 0);
    Promise.all([loadPost(day, slug), import('./markdown.ts')]).then(
      ([p, m]) => {
        if (!live) return;
        setPost(p);
        setHtml(m.render(p.body, day, slug));
        document.title = `${p.title} · AI Research Index`;
      },
      () => live && setFailed(true),
    );
    markOpened(item);
    // 只累计页面可见的时间
    let ms = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') ms += 1000;
      if (ms >= READ_AFTER) {
        markRead(item);
        window.clearInterval(timer);
      }
    }, 1000);
    return () => {
      live = false;
      window.clearInterval(timer);
      document.title = 'AI Research Index';
    };
  }, [day, slug, item, attempt]);

  const share = async () => {
    const url = new URL(postHref(day, slug), location.href).href;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: post?.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('链接已复制');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('复制失败，请从地址栏复制链接');
    }
  };
  const hide = () => {
    toggle('hidden', item);
    onClose();
    toast('会减少这类内容', () => toggle('hidden', item));
  };

  const s = post?.source;
  const report = `${REPO}/issues/new?title=${encodeURIComponent(`解读有误：${post?.title ?? slug}`)}&body=${encodeURIComponent(`post：${day}/${slug}\n原文：${s?.url ?? ''}\n\n哪里有误：\n`)}`;
  const links = post
    ? ([['原文', s!.url], ['PDF', post.paper?.pdf], ['代码', post.paper?.code], ['项目主页', post.paper?.project]] as const).filter(([, u]) => http(u))
    : [];
  const pictures = post && post.images.length > 0 && !noImages;

  return (
    <dialog ref={dialog} className="detail" aria-label={post?.title ?? '论文解读'} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === dialog.current && onClose()}>
      <button className="close" onClick={onClose} aria-label="关闭"><Icon name="close" /></button>
      <div className="sheet" ref={scroller} tabIndex={-1} autoFocus>
        <div className="media">
          {pictures && <Gallery key={slug} post={post} item={item} onAllBroken={() => setNoImages(true)} />}
          {post && !pictures && <TextCover text={post.highlights?.[0] ?? post.title} channel={item.channel} />}
        </div>
        <div className="content">
          {failed && (
            <div className="feed-end">
              没能打开这篇解读。<button className="link" onClick={() => setAttempt((n) => n + 1)}>重试</button>
            </div>
          )}
          {!post && !failed && <div className="feed-end" role="status">正在加载…</div>}
          {post && s && (
            <>
              <header>
                <h1>{post.title}</h1>
                <p className="original" lang="en">{s.title}</p>
                <p className="authors">{s.authors.slice(0, 6).join('、')}{s.authors.length > 6 && ` 等 ${s.authors.length} 人`}</p>
                <p className="facts">
                  {[post.paper?.venue, post.paper?.affiliations?.slice(0, 3).join('、'), s.published && `${s.published} 公开`].filter(Boolean).join(' · ')}
                </p>
                <nav className="links" aria-label="论文链接">
                  {links.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer">{name}</a>)}
                </nav>
              </header>
              {post.highlights && post.highlights.length > 0 && (
                <ul className="highlights">{post.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
              )}
              {post.body ? <div className="prose" lang="zh-CN" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="pending">解读待补充，可以先看原文。</p>}
              <div className="tags">
                <button onClick={() => onTag(channelName(item.channel))}>{channelName(item.channel)}</button>
                {post.tags?.map((t) => <button key={t} onClick={() => onTag(t)}>#{t}</button>)}
              </div>
              <p className="origin">
                {post.date.slice(0, 10)} 发布，解读由 AI 生成{post.generator?.model && `（${post.generator.model}）`}，请以原论文为准。
                {post.placeholder && '这是测试用的示例。'}{' '}
                <a href={report} target="_blank" rel="noopener noreferrer">报告错误</a>
              </p>
              <Similar item={item} pool={pool} onOpen={onOpen} />
            </>
          )}
        </div>
      </div>
      <div className="actions">
        <button aria-pressed={Boolean(likes[slug])} className="like" onClick={() => toggle('likes', item)}><Icon name="heart" fill={Boolean(likes[slug])} />点赞</button>
        <button aria-pressed={Boolean(saves[slug])} className="save" onClick={() => toggle('saves', item)}><Icon name="star" fill={Boolean(saves[slug])} />收藏</button>
        <button onClick={share}><Icon name="share" />分享</button>
        <button onClick={hide}><Icon name="hide" />不感兴趣</button>
      </div>
    </dialog>
  );
}
