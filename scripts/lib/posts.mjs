// Reads and validates the posts branch. The format is in docs/post-format.md.
import fs from 'node:fs';
import path from 'node:path';
import { load, CORE_SCHEMA } from 'js-yaml';

export const CHANNELS = JSON.parse(
  fs.readFileSync(new URL('../../shared/channels.json', import.meta.url), 'utf8'),
);
const channelIds = new Set(CHANNELS);
export const TRANSLATIONS = ['zh']; // besides English, which every post must have
const SUPPORTED_TYPES = new Set(['paper']);
const RESERVED_TYPES = new Set(['dataset', 'blog', 'x']);
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const IMAGE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const DATE = /^(\d{4}-\d{2}-\d{2})(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;
const MAX_ASSET = 5 * 1024 * 1024;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim() !== '';

export function isHttp(v) {
  if (!isStr(v)) return false;
  try {
    return ['http:', 'https:'].includes(new URL(v).protocol);
  } catch {
    return false;
  }
}

function validDate(v) {
  if (!isStr(v) || !DATE.test(v)) return false;
  const day = v.slice(0, 10);
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === day && !Number.isNaN(Date.parse(v));
}

export function splitFrontmatter(text) {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!m) throw new Error('missing frontmatter (the file must start with ---)');
  const data = load(m[1], { schema: CORE_SCHEMA });
  if (!isObj(data)) throw new Error('frontmatter is not a mapping');
  return { data, body: text.slice(m[0].length).trim() };
}

/** Image paths used in the body, ignoring code. */
export function bodyImages(body) {
  const text = body.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').replace(/`[^`\n]*`/g, '');
  return [...text.matchAll(/!\[[^\]]*\]\(\s*<?([^\s)>]+)>?[^)]*\)/g)].map((m) => m[1]);
}

/** Validates one post. ctx: { slug, dir, remoteMedia } */
export function checkPost(d, body, ctx) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const optional = (obj, name, key, ok, what) => {
    if (obj[key] !== undefined && obj[key] !== null && !ok(obj[key])) err(`${name}${key} ${what}`);
  };
  const strList = (v) => Array.isArray(v) && v.every(isStr);

  if (!SLUG.test(ctx.slug)) err(`slug "${ctx.slug}" has characters that are not allowed`);
  if (d.schema !== 1) err('schema must be 1');
  if (!SUPPORTED_TYPES.has(d.type)) {
    if (RESERVED_TYPES.has(d.type)) return { errors, warnings: [`type ${d.type} is not supported yet and will not be published`], skip: true };
    err(`invalid type: ${d.type}`);
  }
  if (!isStr(d.title)) err('missing title');
  else if ([...d.title].length > 120) err('title is longer than 120 characters');
  if (!isStr(d.summary)) err('missing summary');
  else if ([...d.summary].length > 400) err('summary is longer than 400 characters');
  if (!validDate(d.date)) err('date must be YYYY-MM-DD or an ISO 8601 time with a time zone');

  if (d.channel !== undefined && !channelIds.has(d.channel)) warnings.push(`unknown channel ${d.channel}, treated as other`);
  optional(d, '', 'tags', (v) => strList(v) && v.length <= 8, 'must be a list of at most 8 strings');
  optional(d, '', 'highlights', (v) => strList(v) && v.length <= 5 && v.every((h) => [...h].length <= 120), 'must be a list of at most 5 strings of up to 120 characters');
  optional(d, '', 'lang', isStr, 'must be a string');
  optional(d, '', 'draft', (v) => typeof v === 'boolean', 'must be true or false');
  optional(d, '', 'placeholder', (v) => typeof v === 'boolean', 'must be true or false');
  optional(d, '', 'related', strList, 'must be a list of strings');
  optional(d, '', 'generator', (v) => isObj(v) && isStr(v.name) && (v.model == null || isStr(v.model)), 'must have a name');

  const s = d.source;
  if (!isObj(s)) err('missing source');
  else {
    if (!isStr(s.platform)) err('missing source.platform');
    if (typeof s.id === 'number') err('source.id must be quoted, or trailing zeros are lost');
    else if (!isStr(s.id)) err('missing source.id');
    else if (isStr(s.platform) && ctx.slug.toLowerCase() !== `${s.platform}-${s.id.replaceAll('/', '--')}`.toLowerCase())
      err(`slug should be ${s.platform}-${s.id.replaceAll('/', '--')}`);
    if (s.platform === 'arxiv' && /v\d+$/i.test(String(s.id))) err('source.id must not include the arXiv version; put it in source.version');
    if (d.type === 'paper' && s.platform !== 'arxiv' && Array.isArray(s.aliases) && s.aliases.some((a) => /^arxiv-/i.test(a))) err('a paper that is on arXiv must use its arXiv id; list this id in source.aliases instead');
    if (!isHttp(s.url)) err('source.url must be an http(s) link');
    if (!isStr(s.title)) err('missing source.title');
    if (!strList(s.authors) || s.authors.length === 0) err('source.authors needs at least one author, all strings');
    for (const k of ['published', 'updated']) optional(s, 'source.', k, (v) => validDate(v) && v.length === 10, 'must be YYYY-MM-DD');
    optional(s, 'source.', 'version', (v) => Number.isInteger(v) && v > 0, 'must be a positive integer');
    if (validDate(s.published) && validDate(d.date) && Date.parse(s.published) > Date.parse(d.date) + 86_400_000) err('source.published is later than date');
    if (s.published == null) warnings.push('no source.published; the indexing date is used to filter by time');
    optional(s, 'source.', 'license', isHttp, 'must be a licence URL');
    optional(s, 'source.', 'aliases', (v) => Array.isArray(v) && v.every((a) => isStr(a) && SLUG.test(a)), 'must be a list of slugs');
  }
  if (d.paper !== undefined && d.paper !== null) {
    if (!isObj(d.paper)) err('paper must be a mapping');
    else {
      optional(d.paper, 'paper.', 'venue', isStr, 'must be a string');
      optional(d.paper, 'paper.', 'affiliations', strList, 'must be a list of strings');
      for (const k of ['pdf', 'code', 'project']) optional(d.paper, 'paper.', k, isHttp, 'must be an http(s) link');
    }
  }

  checkMedia(d, body, ctx, err);
  if (!body) warnings.push('empty body; the site will say the write-up is not ready');
  return { errors, warnings, skip: false };
}

/** Validates a translation. Only text fields and images can be translated; everything else comes from the English file. */
export function checkTranslation(t, body, base, ctx) {
  const errors = [];
  const err = (m) => errors.push(m);
  const strList = (v) => Array.isArray(v) && v.every(isStr);
  const allowed = ['title', 'summary', 'tags', 'highlights', 'cover', 'images'];
  for (const k of Object.keys(t)) if (!allowed.includes(k)) err(`${k} belongs in the English file`);
  if (!isStr(t.title) || [...t.title].length > 120) err('title is missing or longer than 120 characters');
  if (!isStr(t.summary) || [...t.summary].length > 400) err('summary is missing or longer than 400 characters');
  if (t.tags != null && (!strList(t.tags) || t.tags.length !== (base.tags ?? []).length)) err('tags must match the English tags one to one');
  if (t.highlights != null && (!strList(t.highlights) || t.highlights.length > 5 || t.highlights.some((h) => [...h].length > 120))) err('highlights must be a list of at most 5 strings of up to 120 characters');
  checkMedia(t, body, ctx, err);
  if (!body) err('empty body');
  return errors;
}

function checkMedia(d, body, ctx, err) {
  const optional = (obj, name, key, ok, what) => {
    if (obj[key] !== undefined && obj[key] !== null && !ok(obj[key])) err(`${name}${key} ${what}`);
  };
  const images = [];
  if (d.cover != null) images.push(['cover', d.cover]);
  if (d.images != null) {
    if (!Array.isArray(d.images) || d.images.length > 18 || !d.images.every(isObj)) err('images must be a list of at most 18 {src, caption?} items');
    else
      d.images.forEach((im, i) => {
        images.push([`images[${i}].src`, im.src]);
        optional(im, `images[${i}].`, 'caption', isStr, 'must be a string');
        if (!isHttp(im.from)) err(`images[${i}].from must be the http(s) address of the page or PDF the image was taken from`);
        optional(im, `images[${i}].`, 'license', isHttp, 'must be a licence URL');
        for (const k of ['width', 'height']) optional(im, `images[${i}].`, k, (v) => Number.isInteger(v) && v > 0, 'must be a positive integer');
      });
  }
  for (const src of bodyImages(body)) images.push(['body image', src]);
  for (const [where, src] of images) {
    const problem = checkImage(src, ctx);
    if (problem) err(`${where}: ${problem}`);
  }
}

function checkImage(src, { dir, remoteMedia }) {
  if (!isStr(src)) return 'must be an image path';
  if (/^(https?:)?\/\//i.test(src)) return `${src} is on another site; save the image in the post folder`;
  if (/^[a-z][a-z0-9+.-]*:|^[\\/]|\\/i.test(src)) return `${src} is not a relative path`;
  if (!IMAGE.test(src)) return `${src} is not a supported image format`;
  if (path.posix.normalize(src).startsWith('..')) return `${src} points outside the folder`;
  if (remoteMedia) return null;
  const file = path.join(dir, src);
  if (!fs.existsSync(file)) return `${src} not found`;
  if (fs.lstatSync(file).isSymbolicLink() || !fs.realpathSync(file).startsWith(fs.realpathSync(dir) + path.sep)) return `${src} must not be a symbolic link`;
  if (fs.statSync(file).size > MAX_ASSET) return `${src} is larger than 5 MB`;
  return null;
}

const dirs = (p) => fs.readdirSync(p, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

/** The day a post counts as: when the original was first made public, not when it was indexed. */
export const publicDay = (d) => d.source.published ?? d.date.slice(0, 10);

/** Walks posts/<slug> and returns { posts, problems }. problems: { file, level, message } */
export function loadPosts(root, { remoteMedia = false } = {}) {
  const base = path.join(root, 'posts');
  if (!fs.existsSync(base)) throw new Error(`${root} has no posts directory`);
  const posts = [];
  const problems = [];
  const report = (file, level, message) => problems.push({ file: path.relative(root, file), level, message });

  for (const entry of dirs(base)) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(base, entry.name);
    if (!entry.isDirectory()) {
      report(full, 'error', 'every post must be a folder with an index.md');
      continue;
    }
    const slug = entry.name;
    const file = path.join(full, 'index.md');
    try {
      if (!fs.existsSync(file) || !fs.lstatSync(file).isFile()) throw new Error('the folder has no index.md; posts go directly under posts/<id>/');
      const { data, body } = splitFrontmatter(fs.readFileSync(file, 'utf8'));
      const ctx = { slug, dir: full, remoteMedia };
      const { errors, warnings, skip } = checkPost(data, body, ctx);
      errors.forEach((m) => report(file, 'error', m));
      warnings.forEach((m) => report(file, 'warning', m));
      if (errors.length || skip) continue;
      posts.push({ ...ctx, day: publicDay(data), file, data, body, translations: loadTranslations(file, data, ctx, report) });
    } catch (e) {
      report(file, 'error', e.message.split('\n')[0]);
    }
  }

  // Slugs and aliases are unique across the database; the first one wins.
  const seen = new Map();
  const unique = [];
  for (const p of posts) {
    const keys = [...new Set([p.slug, ...(p.data.source.aliases ?? [])].map((k) => k.toLowerCase()))];
    const clash = keys.find((k) => seen.has(k));
    if (clash) {
      report(p.file, 'error', `duplicate of ${path.relative(root, seen.get(clash))} (${clash})`);
      continue;
    }
    keys.forEach((k) => seen.set(k, p.file));
    unique.push(p);
  }
  return { posts: unique, problems };
}

/** index.zh.md next to index.md. A bad translation is dropped; the English post stays. */
function loadTranslations(file, base, ctx, report) {
  const out = {};
  for (const lang of TRANSLATIONS) {
    const tfile = file.replace(/\.md$/, `.${lang}.md`);
    if (!fs.existsSync(tfile)) continue;
    try {
      if (!fs.lstatSync(tfile).isFile()) throw new Error('not a regular file');
      const { data, body } = splitFrontmatter(fs.readFileSync(tfile, 'utf8'));
      const errors = checkTranslation(data, body, base, ctx);
      errors.forEach((m) => report(tfile, 'error', m));
      if (!errors.length) out[lang] = { data, body };
    } catch (e) {
      report(tfile, 'error', e.message.split('\n')[0]);
    }
  }
  return out;
}

/** Merges every signals file by slug. Later files win field by field. model is that of the newest file with vectors. */
export function loadSignals(root) {
  const base = path.join(root, 'signals');
  const out = { model: null, items: {}, problems: [] };
  if (!fs.existsSync(base)) return out;
  const unit = (v) => v === undefined || (typeof v === 'number' && v >= 0 && v <= 1);
  for (const month of dirs(base).filter((m) => m.isDirectory() && /^\d{4}-\d{2}$/.test(m.name)))
    for (const f of dirs(path.join(base, month.name)).filter((x) => /^\d{2}\.json$/.test(x.name))) {
      const file = path.join(base, month.name, f.name);
      const bad = (message) => out.problems.push({ file: path.relative(root, file), level: 'error', message });
      let raw;
      try {
        raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (e) {
        bad(`invalid JSON: ${e.message}`);
        continue;
      }
      if (!isObj(raw) || !isObj(raw.items)) {
        bad('missing items');
        continue;
      }
      let dim = 0;
      for (const [slug, it] of Object.entries(raw.items)) {
        if (!isObj(it) || !unit(it.quality) || !unit(it.heat)) { bad(`${slug}: quality and heat must be between 0 and 1`); continue; }
        if (it.vector !== undefined) {
          const n = isStr(it.vector) ? Buffer.from(it.vector, 'base64').length : 0;
          dim ||= n;
          if (!n || n !== dim || !isStr(raw.model)) { bad(`${slug}: vector length differs, or model is missing`); continue; }
          out.model = raw.model;
        }
        out.items[slug] = { ...out.items[slug], ...it, ...(it.vector !== undefined && { model: raw.model }) };
      }
    }
  return out;
}

export function printProblems(problems) {
  const ci = process.env.GITHUB_ACTIONS === 'true';
  const esc = (s) => String(s).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  for (const { file, level, message } of problems)
    console.log(ci ? `::${level}::${esc(`${file}: ${message}`)}` : `${level === 'error' ? '✗' : '!'} ${file}: ${message}`);
}
