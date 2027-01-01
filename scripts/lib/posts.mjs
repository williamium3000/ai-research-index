// Reads and validates the posts branch. The format is in docs/post-format.md.
import fs from 'node:fs';
import path from 'node:path';
import { load, CORE_SCHEMA } from 'js-yaml';
import { checkIds } from './ids.mjs';
import { probeMp4 } from './mp4.mjs';

export const AREAS = JSON.parse(
  fs.readFileSync(new URL('../../shared/areas.json', import.meta.url), 'utf8'),
);
const areaIds = new Set(AREAS);
export const TRANSLATIONS = ['zh']; // besides English, which every post must have
const SUPPORTED_TYPES = new Set(['paper']);
const RESERVED_TYPES = new Set(['dataset', 'blog', 'x']);
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const IMAGE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ASSET = 5 * 1024 * 1024;
const MAX_VIDEO = 50 * 1024 * 1024; // GitHub warns above 50 MB and rejects above 100 MB

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isAbstract = (v) => isStr(v) && v.length <= 10_000;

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
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === v;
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
    if (RESERVED_TYPES.has(d.type)) return { errors: isObj(d.source) ? checkIds(d.type, d.source, ctx.slug) : ['missing source'], warnings: [`type ${d.type} is not supported yet and will not be published`], skip: true };
    err(`invalid type: ${d.type}`);
  }
  if (!isStr(d.title)) err('missing title');
  else if ([...d.title].length > 120) err('title is longer than 120 characters');
  if (!isStr(d.tldr)) err('missing tldr');
  else if ([...d.tldr].length > 400) err('tldr is longer than 400 characters');
  optional(d, '', 'abstract', isAbstract, 'must be a string of up to 10,000 characters');
  if (!validDate(d.date)) err('date must be YYYY-MM-DD, the day the original was first made public');
  else if (Date.parse(d.date) > Date.now() + 86_400_000) err('date is in the future');

  if (d.area !== undefined && !areaIds.has(d.area)) warnings.push(`unknown area ${d.area}, treated as other`);
  optional(d, '', 'tags', (v) => strList(v) && v.length <= 8, 'must be a list of at most 8 strings');
  optional(d, '', 'lang', isStr, 'must be a string');
  optional(d, '', 'draft', (v) => typeof v === 'boolean', 'must be true or false');
  optional(d, '', 'placeholder', (v) => typeof v === 'boolean', 'must be true or false');
  optional(d, '', 'related', strList, 'must be a list of strings');
  optional(d, '', 'generator', (v) => isObj(v) && isStr(v.name) && (v.model == null || isStr(v.model)), 'must have a name');

  const s = d.source;
  if (!isObj(s)) err('missing source');
  else {
    checkIds(d.type, s, ctx.slug).forEach(err);
    if (!isHttp(s.url)) err('source.url must be an http(s) link');
    if (!isStr(s.title)) err('missing source.title');
    if (!strList(s.authors) || s.authors.length === 0) err('source.authors needs at least one author, all strings');
    optional(s, 'source.', 'updated', validDate, 'must be YYYY-MM-DD');
    optional(s, 'source.', 'version', (v) => Number.isInteger(v) && v > 0, 'must be a positive integer');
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

/** Validates a translation. Only text fields, images and videos can be translated; everything else comes from the English file. */
export function checkTranslation(t, body, base, ctx) {
  const errors = [];
  const err = (m) => errors.push(m);
  const strList = (v) => Array.isArray(v) && v.every(isStr);
  const allowed = ['title', 'tldr', 'abstract', 'tags', 'cover', 'images', 'videos'];
  for (const k of Object.keys(t)) if (!allowed.includes(k)) err(`${k} belongs in the English file`);
  if (!isStr(t.title) || [...t.title].length > 120) err('title is missing or longer than 120 characters');
  if (!isStr(t.tldr) || [...t.tldr].length > 400) err('tldr is missing or longer than 400 characters');
  if (t.abstract != null && !isAbstract(t.abstract)) err('abstract must be a string of up to 10,000 characters');
  if (t.tags != null && (!strList(t.tags) || t.tags.length !== (base.tags ?? []).length)) err('tags must match the English tags one to one');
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
  if (d.videos != null) {
    if (!Array.isArray(d.videos) || d.videos.length > 3 || !d.videos.every(isObj)) err('videos must be a list of at most 3 {src, cover, by, caption?} items');
    else
      d.videos.forEach((v, i) => {
        const name = `videos[${i}].`;
        const problem = checkVideo(v.src, ctx);
        if (problem) err(`${name}src: ${problem}`);
        images.push([`${name}cover`, v.cover]);
        if (!['author', 'us'].includes(v.by)) err(`${name}by must be author or us`);
        if (v.by === 'author' && !isHttp(v.from)) err(`${name}from must be the http(s) address the authors published the video at`);
        if (v.by !== 'author') optional(v, name, 'from', isHttp, 'must be an http(s) link');
        optional(v, name, 'caption', isStr, 'must be a string');
        optional(v, name, 'license', isHttp, 'must be a licence URL');
        optional(v, name, 'lang', (l) => isStr(l) && /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(l), 'must be a language code such as en or zh');
      });
  }
  for (const src of bodyImages(body)) images.push(['body image', src]);
  for (const [where, src] of images) {
    const problem = checkImage(src, ctx);
    if (problem) err(`${where}: ${problem}`);
  }
}

const checkImage = (src, ctx) => checkFile(src, ctx, 'image', IMAGE, MAX_ASSET);

function checkVideo(src, ctx) {
  const problem = checkFile(src, ctx, 'video', /\.mp4$/i, MAX_VIDEO);
  if (problem || ctx.remoteMedia) return problem;
  const v = probeMp4(path.join(ctx.dir, src));
  if (!v) return `${src} is not a readable MP4`;
  if (v.codec !== 'h264') return `${src} must use H.264, not ${v.codec}`;
  if (Math.min(v.width, v.height) > 720) return `${src} is ${v.width}x${v.height}; the limit is 720p`;
  if (!v.fastStart) return `${src} cannot play before it is fully downloaded; encode it with -movflags +faststart`;
  return null;
}

/** Shared by images and videos: a file of an allowed format and size inside the post folder. */
function checkFile(src, { dir, remoteMedia }, kind, format, max) {
  if (!isStr(src)) return `must be the path of ${kind === 'image' ? 'an image' : 'a video'}`;
  if (/^(https?:)?\/\//i.test(src)) return `${src} is on another site; save the ${kind} in the post folder`;
  if (/^[a-z][a-z0-9+.-]*:|^[\\/]|\\/i.test(src)) return `${src} is not a relative path`;
  if (!format.test(src)) return `${src} is not a supported ${kind} format`;
  if (path.posix.normalize(src).startsWith('..')) return `${src} points outside the folder`;
  if (remoteMedia) return null;
  const file = path.join(dir, src);
  if (!fs.existsSync(file)) return `${src} not found`;
  if (fs.lstatSync(file).isSymbolicLink() || !fs.realpathSync(file).startsWith(fs.realpathSync(dir) + path.sep)) return `${src} must not be a symbolic link`;
  if (fs.statSync(file).size > max) return `${src} is larger than ${max / 1024 / 1024} MB`;
  return null;
}

const dirs = (p) => fs.readdirSync(p, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

/**
 * Walks posts/<slug> and returns { posts, problems, ids }. problems: { file, level, message }
 * ids maps every id and alias, in lower case, to its folder. It covers drafts, reserved types and posts
 * with errors too, because whoever adds posts must not create a second folder for any of them.
 */
export function loadPosts(root, { remoteMedia = false } = {}) {
  const base = path.join(root, 'posts');
  if (!fs.existsSync(base)) throw new Error(`${root} has no posts directory`);
  const posts = [];
  const problems = [];
  const folders = {};
  const aliases = {};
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
    folders[slug.toLowerCase()] ??= slug;
    try {
      if (!fs.existsSync(file) || !fs.lstatSync(file).isFile()) throw new Error('the folder has no index.md; posts go directly under posts/<id>/');
      const { data, body } = splitFrontmatter(fs.readFileSync(file, 'utf8'));
      for (const a of Array.isArray(data.source?.aliases) ? data.source.aliases : []) if (isStr(a)) aliases[a.toLowerCase()] ??= slug;
      const ctx = { slug, dir: full, remoteMedia };
      const { errors, warnings, skip } = checkPost(data, body, ctx);
      errors.forEach((m) => report(file, 'error', m));
      warnings.forEach((m) => report(file, 'warning', m));
      if (errors.length || skip) continue;
      posts.push({ ...ctx, day: data.date, file, data, body, translations: loadTranslations(file, data, ctx, report) });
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
  const ids = Object.fromEntries(Object.entries({ ...aliases, ...folders }).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { posts: unique, problems, ids };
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
