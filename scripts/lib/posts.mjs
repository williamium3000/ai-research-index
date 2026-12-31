// 读取并校验 posts 分支的内容。格式见 docs/post-format.md。
import fs from 'node:fs';
import path from 'node:path';
import { load, CORE_SCHEMA } from 'js-yaml';

export const CHANNELS = JSON.parse(
  fs.readFileSync(new URL('../../shared/channels.json', import.meta.url), 'utf8'),
);
const channelIds = new Set(CHANNELS.map((c) => c.id));
const SUPPORTED_TYPES = new Set(['paper']);
const RESERVED_TYPES = new Set(['dataset', 'blog', 'x']);
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const IMAGE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const DATE = /^(\d{4}-\d{2}-\d{2})(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;
const MAX_ASSET = 5 * 1024 * 1024;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
export const isRemote = (src) => /^https:\/\//i.test(src);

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
  if (!m) throw new Error('缺少 frontmatter（文件必须以 --- 开头）');
  const data = load(m[1], { schema: CORE_SCHEMA });
  if (!isObj(data)) throw new Error('frontmatter 不是键值结构');
  return { data, body: text.slice(m[0].length).trim() };
}

/** 正文里引用的图片路径，忽略代码。 */
export function bodyImages(body) {
  const text = body.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').replace(/`[^`\n]*`/g, '');
  return [...text.matchAll(/!\[[^\]]*\]\(\s*<?([^\s)>]+)>?[^)]*\)/g)].map((m) => m[1]);
}

/** 校验一个 post。ctx: { slug, day, dir(没有 folder 时为 null), remoteMedia } */
export function checkPost(d, body, ctx) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const optional = (obj, name, key, ok, what) => {
    if (obj[key] !== undefined && obj[key] !== null && !ok(obj[key])) err(`${name}${key} ${what}`);
  };
  const strList = (v) => Array.isArray(v) && v.every(isStr);

  if (!SLUG.test(ctx.slug)) err(`slug “${ctx.slug}” 含有不允许的字符`);
  if (d.schema !== 1) err('schema 必须是 1');
  if (!SUPPORTED_TYPES.has(d.type)) {
    if (RESERVED_TYPES.has(d.type)) return { errors, warnings: [`type ${d.type} 尚未支持，不会发布`], skip: true };
    err(`type 无效：${d.type}`);
  }
  if (!isStr(d.title)) err('缺少 title');
  else if ([...d.title].length > 60) err('title 超过 60 字');
  if (!isStr(d.summary)) err('缺少 summary');
  else if ([...d.summary].length > 200) err('summary 超过 200 字');
  if (!validDate(d.date)) err('date 必须是 YYYY-MM-DD 或带时区的 ISO 8601 时间');
  else if (d.date.slice(0, 10) !== ctx.day) err(`date 是 ${d.date.slice(0, 10)}，但文件放在 ${ctx.day}`);

  if (d.channel !== undefined && !channelIds.has(d.channel)) warnings.push(`未知 channel：${d.channel}，按 other 处理`);
  optional(d, '', 'tags', (v) => strList(v) && v.length <= 8, '必须是字符串列表，最多 8 个');
  optional(d, '', 'highlights', (v) => strList(v) && v.length <= 5 && v.every((h) => [...h].length <= 60), '必须是字符串列表，最多 5 条，每条 60 字以内');
  optional(d, '', 'lang', isStr, '必须是字符串');
  optional(d, '', 'draft', (v) => typeof v === 'boolean', '必须是 true 或 false');
  optional(d, '', 'placeholder', (v) => typeof v === 'boolean', '必须是 true 或 false');
  optional(d, '', 'related', strList, '必须是字符串列表');
  optional(d, '', 'generator', (v) => isObj(v) && isStr(v.name) && (v.model == null || isStr(v.model)), '必须包含 name');

  const s = d.source;
  if (!isObj(s)) err('缺少 source');
  else {
    if (!isStr(s.platform)) err('缺少 source.platform');
    if (typeof s.id === 'number') err('source.id 必须加引号，否则末尾的 0 会丢失');
    else if (!isStr(s.id)) err('缺少 source.id');
    else if (isStr(s.platform) && ctx.slug.toLowerCase() !== `${s.platform}-${s.id.replaceAll('/', '--')}`.toLowerCase())
      err(`slug 应为 ${s.platform}-${s.id.replaceAll('/', '--')}`);
    if (!isHttp(s.url)) err('source.url 必须是 http(s) 链接');
    if (!isStr(s.title)) err('缺少 source.title');
    if (!strList(s.authors) || s.authors.length === 0) err('source.authors 至少要有一位作者，且都是字符串');
    optional(s, 'source.', 'published', (v) => validDate(v) && v.length === 10, '必须是 YYYY-MM-DD');
    optional(s, 'source.', 'license', isHttp, '必须是许可证网址');
    optional(s, 'source.', 'aliases', (v) => Array.isArray(v) && v.every((a) => isStr(a) && SLUG.test(a)), '必须是 slug 列表');
  }
  if (d.paper !== undefined && d.paper !== null) {
    if (!isObj(d.paper)) err('paper 必须是对象');
    else {
      optional(d.paper, 'paper.', 'venue', isStr, '必须是字符串');
      optional(d.paper, 'paper.', 'affiliations', strList, '必须是字符串列表');
      for (const k of ['pdf', 'code', 'project']) optional(d.paper, 'paper.', k, isHttp, '必须是 http(s) 链接');
    }
  }

  const images = [];
  if (d.cover != null) images.push(['cover', d.cover]);
  if (d.images != null) {
    if (!Array.isArray(d.images) || d.images.length > 18 || !d.images.every(isObj)) err('images 必须是 {src, caption?} 列表，最多 18 张');
    else
      d.images.forEach((im, i) => {
        images.push([`images[${i}].src`, im.src]);
        optional(im, `images[${i}].`, 'caption', isStr, '必须是字符串');
        for (const k of ['width', 'height']) optional(im, `images[${i}].`, k, (v) => Number.isInteger(v) && v > 0, '必须是正整数');
      });
  }
  for (const src of bodyImages(body)) images.push(['正文图片', src]);
  for (const [where, src] of images) {
    const problem = checkImage(src, ctx);
    if (problem) err(`${where}：${problem}`);
  }
  if (!body) warnings.push('正文为空，网站会显示“解读待补充”');
  return { errors, warnings, skip: false };
}

function checkImage(src, { dir, remoteMedia }) {
  if (!isStr(src)) return '必须是图片路径';
  if (isRemote(src)) return isHttp(src) ? null : `无效链接 ${src}`;
  if (/^[a-z][a-z0-9+.-]*:|^[\\/]|\\/i.test(src)) return `${src} 不是相对路径或 https 链接`;
  if (!IMAGE.test(src)) return `${src} 不是支持的图片格式`;
  if (path.posix.normalize(src).startsWith('..')) return `${src} 指向 folder 之外`;
  if (!dir) return `单个 md 不能引用本地图片 ${src}，请改用 folder`;
  if (remoteMedia) return null;
  const file = path.join(dir, src);
  if (!fs.existsSync(file)) return `找不到 ${src}`;
  if (fs.lstatSync(file).isSymbolicLink() || !fs.realpathSync(file).startsWith(fs.realpathSync(dir) + path.sep)) return `${src} 不能是符号链接`;
  if (fs.statSync(file).size > MAX_ASSET) return `${src} 超过 5 MB`;
  return null;
}

const dirs = (p) => fs.readdirSync(p, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

/** 遍历 posts/YYYY-MM/DD，返回 { posts, problems }。problems: { file, level, message } */
export function loadPosts(root, { remoteMedia = false } = {}) {
  const base = path.join(root, 'posts');
  if (!fs.existsSync(base)) throw new Error(`${root} 里没有 posts 目录`);
  const posts = [];
  const problems = [];
  const report = (file, level, message) => problems.push({ file: path.relative(root, file), level, message });

  for (const month of dirs(base)) {
    const mdir = path.join(base, month.name);
    if (month.name.startsWith('.')) continue;
    if (!month.isDirectory() || !/^\d{4}-\d{2}$/.test(month.name)) {
      report(mdir, 'error', '应为 YYYY-MM 文件夹');
      continue;
    }
    for (const dd of dirs(mdir)) {
      const ddir = path.join(mdir, dd.name);
      if (dd.name.startsWith('.')) continue;
      if (!dd.isDirectory() || !/^\d{2}$/.test(dd.name)) {
        report(ddir, 'error', '应为 DD 文件夹');
        continue;
      }
      for (const entry of dirs(ddir)) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(ddir, entry.name);
        const folder = entry.isDirectory();
        const file = folder ? path.join(full, 'index.md') : full;
        if (!folder && !(entry.isFile() && entry.name.endsWith('.md'))) {
          report(full, 'error', '应为 folder 或 .md 文件');
          continue;
        }
        const slug = folder ? entry.name : entry.name.slice(0, -3);
        try {
          if (!fs.existsSync(file) || !fs.lstatSync(file).isFile()) throw new Error('folder 里没有 index.md');
          const { data, body } = splitFrontmatter(fs.readFileSync(file, 'utf8'));
          const ctx = { slug, day: `${month.name}-${dd.name}`, dir: folder ? full : null, remoteMedia };
          const { errors, warnings, skip } = checkPost(data, body, ctx);
          errors.forEach((m) => report(file, 'error', m));
          warnings.forEach((m) => report(file, 'warning', m));
          if (!errors.length && !skip) posts.push({ ...ctx, file, data, body });
        } catch (e) {
          report(file, 'error', e.message.split('\n')[0]);
        }
      }
    }
  }

  // slug 与别名在整个库里唯一，先出现的保留。
  const seen = new Map();
  const unique = [];
  for (const p of posts) {
    const keys = [...new Set([p.slug, ...(p.data.source.aliases ?? [])].map((k) => k.toLowerCase()))];
    const clash = keys.find((k) => seen.has(k));
    if (clash) {
      report(p.file, 'error', `与 ${path.relative(root, seen.get(clash))} 重复（${clash}）`);
      continue;
    }
    keys.forEach((k) => seen.set(k, p.file));
    unique.push(p);
  }
  return { posts: unique, problems };
}

/** 读取某一天的推荐数据；文件不存在时返回空。 */
export function loadSignals(root, day) {
  const file = path.join(root, 'signals', day.slice(0, 7), `${day.slice(8)}.json`);
  if (!fs.existsSync(file)) return { model: null, items: {}, problems: [] };
  const rel = path.relative(root, file);
  const problems = [];
  const bad = (message) => problems.push({ file: rel, level: 'error', message });
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    bad(`不是有效的 JSON：${e.message}`);
    return { model: null, items: {}, problems };
  }
  const items = {};
  if (!isObj(raw) || !isObj(raw.items)) bad('缺少 items');
  else {
    const unit = (v) => v === undefined || (typeof v === 'number' && v >= 0 && v <= 1);
    let dim = 0;
    for (const [slug, it] of Object.entries(raw.items)) {
      if (!isObj(it) || !unit(it.quality) || !unit(it.heat)) { bad(`${slug}：quality 和 heat 必须在 0 到 1 之间`); continue; }
      if (it.vector !== undefined) {
        const n = isStr(it.vector) ? Buffer.from(it.vector, 'base64').length : 0;
        dim ||= n;
        if (!n || n !== dim || !isStr(raw.model)) { bad(`${slug}：vector 长度不一致，或缺少 model`); continue; }
      }
      items[slug] = it;
    }
  }
  return { model: isObj(raw) && isStr(raw.model) ? raw.model : null, items, problems };
}

export function printProblems(problems) {
  const ci = process.env.GITHUB_ACTIONS === 'true';
  const esc = (s) => String(s).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  for (const { file, level, message } of problems)
    console.log(ci ? `::${level}::${esc(`${file}：${message}`)}` : `${level === 'error' ? '✗' : '!'} ${file}：${message}`);
}
