// Loaded only when a post is opened. Raw HTML is off, and links are limited to the protocols markdown-it considers safe.
import MarkdownIt from 'markdown-it';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { mediaUrl } from './data.ts';

interface Env { slug: string; figure: boolean }
const decode = (s: string) => {
  try {
    return decodeURI(s);
  } catch {
    return s;
  }
};

const md = new MarkdownIt({ html: false, linkify: true, breaks: false });
const tex = (src: string, displayMode: boolean) => katex.renderToString(src, { displayMode, throwOnError: false, trust: false, maxExpand: 500, maxSize: 20 });

const inlineMath: Parameters<typeof md.inline.ruler.push>[1] = (state, silent) => {
  const { src, pos } = state;
  if (src[pos] !== '$') return false;
  const display = src[pos + 1] === '$';
  const start = pos + (display ? 2 : 1);
  if (!display && /\s/.test(src[start] ?? ' ')) return false;
  let end = start;
  while ((end = src.indexOf(display ? '$$' : '$', end)) >= 0 && src[end - 1] === '\\') end++;
  if (end <= start) return false;
  // Amounts such as "$5 to $10" are not maths
  if (!display && (/\s/.test(src[end - 1]) || /\d/.test(src[end + 1] ?? ''))) return false;
  if (!silent) {
    const t = state.push('math', '', 0);
    t.content = src.slice(start, end);
    t.meta = { display };
  }
  state.pos = end + (display ? 2 : 1);
  return true;
};
md.inline.ruler.after('escape', 'math', inlineMath);

md.block.ruler.before(
  'paragraph',
  'math_block',
  (state, line, endLine, silent) => {
    const at = (n: number) => state.src.slice(state.bMarks[n] + state.tShift[n], state.eMarks[n]).trim();
    const first = at(line);
    if (!first.startsWith('$$')) return false;
    let last = line;
    let content = first.slice(2);
    if (content.endsWith('$$')) content = content.slice(0, -2);
    else {
      if (content.includes('$$')) return false;
      for (last = line + 1; ; last++) {
        if (last >= endLine) return false;
        const text = at(last);
        if (text.endsWith('$$')) {
          content += `\n${text.slice(0, -2)}`;
          break;
        }
        content += `\n${text}`;
      }
    }
    if (silent) return true;
    const t = state.push('math', '', 0);
    t.block = true;
    t.content = content;
    t.meta = { display: true };
    t.map = [line, last + 1];
    state.line = last + 1;
    return true;
  },
  { alt: ['paragraph', 'list'] },
);
md.renderer.rules.math = (tokens, i) => {
  const display = tokens[i].meta?.display === true;
  const html = tex(tokens[i].content.trim(), display);
  return display ? `<div class="scroll">${html}</div>` : html;
};

md.renderer.rules.table_open = () => '<div class="scroll"><table>';
md.renderer.rules.table_close = () => '</table></div>';
md.renderer.rules.link_open = (tokens, i, opts, _env, self) => {
  tokens[i].attrSet('target', '_blank');
  tokens[i].attrSet('rel', 'noopener noreferrer nofollow');
  return self.renderToken(tokens, i, opts);
};
md.renderer.rules.image = (tokens, i, _opts, e) => {
  const env = e as unknown as Env;
  const src = decode(String(tokens[i].attrGet('src') ?? ''));
  const alt = md.utils.escapeHtml(tokens[i].content);
  const img = `<img src="${md.utils.escapeHtml(mediaUrl(src, env.slug))}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer">`;
  return env.figure ? `<figure>${img}${alt ? `<figcaption>${alt}</figcaption>` : ''}</figure>` : img;
};
// An image alone in a paragraph becomes a figure with a caption
const isFigure = (t: { type: string; children?: { type: string }[] | null } | undefined) => t?.type === 'inline' && t.children?.length === 1 && t.children[0].type === 'image';
md.renderer.rules.paragraph_open = (tokens, i, opts, env, self) => {
  if (tokens[i].hidden) return '';
  const figure = isFigure(tokens[i + 1] as never);
  (env as unknown as Env).figure = figure;
  return figure ? '' : self.renderToken(tokens, i, opts);
};
md.renderer.rules.paragraph_close = (tokens, i, opts, env, self) => {
  if (tokens[i].hidden) return '';
  const figure = isFigure(tokens[i - 1] as never);
  (env as unknown as Env).figure = false;
  return figure ? '' : self.renderToken(tokens, i, opts);
};

// Abstracts are the original's own words: only maths is rendered, and everything else is shown as written.
const plain = new MarkdownIt('zero');
plain.inline.ruler.after('escape', 'math', inlineMath);
plain.renderer.rules.math = md.renderer.rules.math;
export const renderPlain = (text: string) => plain.render(text);

export const render = (body: string, slug: string) => md.render(body, { slug, figure: false });
