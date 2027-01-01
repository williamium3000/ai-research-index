// Post ids. The rules are in docs/post-format.md, "Ids"; shared/id-examples.json has test cases for other implementations.
import { createHash } from 'node:crypto';

/** Allowed platforms per type, best first. A post uses the first one it has an id on; the others are aliases. */
export const PLATFORMS = {
  paper: ['arxiv', 'openreview', 'doi', 'web'],
  dataset: ['hf', 'github', 'web'],
  blog: ['web'],
  x: ['x'],
};
const SHAPE = {
  arxiv: [/^(\d{4}\.\d{4,5}|[a-z-]+\/\d{7})$/, 'an arXiv id without its version, such as 1706.03762 or cs/0112017'],
  openreview: [/^[A-Za-z0-9_-]+$/, 'an OpenReview forum id'],
  doi: [/^10\.\d{4,9}\/[^\sA-Z]+$/, 'a lower-case DOI starting with 10.'],
  hf: [/^[A-Za-z0-9][\w.-]*(\/[\w.-]+)?$/, 'org/name'],
  github: [/^[a-z0-9-]+\/[a-z0-9._-]+$/, 'owner/repo in lower case'],
  x: [/^\d+$/, 'the numeric post id'],
  web: [/^[a-z0-9.-]+-[0-9a-f]{8}$/, 'the web id of source.url'],
};
const all = Object.keys(SHAPE);
export const platformOf = (slug) => all.find((p) => slug.startsWith(`${p}-`));

/** <platform>-<id>: "/" becomes "--", and any other character that is not allowed becomes "_" plus its hex bytes. */
export const slugOf = (platform, id) =>
  `${platform}-${id.replaceAll('/', '--').replace(/[^A-Za-z0-9._-]/gu, (c) => [...Buffer.from(c)].map((b) => `_${b.toString(16).padStart(2, '0')}`).join(''))}`;

const TRACKING = /^(utm_.*|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|igshid|mc_cid|mc_eid|_hsenc|_hsmi|ref|ref_src)$/i;
const INDEX = /\/index\.(html?|php)$/i;
const EXTENSION = /\.(html?|php|aspx?|md|pdf)$/i;
// Decodes what never needs escaping and writes other escapes in upper case, so equal addresses compare equal.
const normal = (s) => s.replace(/%[0-9a-f]{2}/gi, (e) => {
  const c = String.fromCharCode(parseInt(e.slice(1), 16));
  return /[A-Za-z0-9._~-]/.test(c) ? c : e.toUpperCase();
});

/** The address as it is hashed: no scheme, "www.", fragment, tracking parameters or trailing slash. */
export function cleanUrl(url) {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('not an http(s) address');
  const path = normal(u.pathname).replace(INDEX, '').replace(/\/+$/, '');
  const query = u.search.slice(1).split('&')
    .map((p) => normal(p.replaceAll('+', '%20')))
    .filter((p) => p && !TRACKING.test(p.split('=')[0]))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return u.host.replace(/^www\./, '') + path + (query.length ? `?${query.join('&')}` : '');
}

/** Id of a page without an id of its own: <domain>-<short title>-<hash>. It depends on the address alone. */
export function webId(url) {
  const clean = cleanUrl(url);
  const [host, ...segments] = clean.split('?')[0].split('/');
  const words = (segments.at(-1) ?? '').replace(EXTENSION, '').replace(/%[0-9A-F]{2}/g, '-').replace(/[A-Z]/g, (c) => c.toLowerCase());
  const short = words.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '') || 'page';
  const hash = createHash('sha256').update(clean).digest('hex').slice(0, 8);
  return `${host.replace(/[^a-z0-9.-]/g, '-')}-${short}-${hash}`;
}

/** Problems with a post's id, its aliases and its folder name. */
export function checkIds(type, s, slug) {
  const allowed = PLATFORMS[type];
  if (!allowed) return [];
  if (!allowed.includes(s.platform)) return [`source.platform must be one of ${allowed.join(', ')} for type ${type}`];
  if (typeof s.id === 'number') return ['source.id must be quoted, or trailing zeros are lost'];
  if (typeof s.id !== 'string' || !s.id) return ['missing source.id'];
  const errors = [];
  const [shape, what] = SHAPE[s.platform];
  if (s.platform === 'arxiv' && /v\d+$/i.test(s.id)) errors.push('source.id must not include the arXiv version; put it in source.version');
  else if (!shape.test(s.id)) errors.push(`source.id must be ${what}`);
  else if (slug !== slugOf(s.platform, s.id)) errors.push(`slug should be ${slugOf(s.platform, s.id)}`);
  if (s.platform === 'doi' && s.id.startsWith('10.48550/arxiv.')) errors.push('this DOI belongs to arXiv; use the arXiv id');
  if (s.platform === 'web' && URL.canParse(s.url ?? '') && /^https?:/i.test(s.url) && s.id !== webId(s.url)) errors.push(`source.id should be ${webId(s.url)} for this source.url`);
  for (const a of Array.isArray(s.aliases) ? s.aliases : []) {
    const p = typeof a === 'string' ? platformOf(a) : undefined;
    if (!p) errors.push(`alias ${a} must start with one of ${all.map((x) => `${x}-`).join(', ')}`);
    else if (allowed.includes(p) && allowed.indexOf(p) < allowed.indexOf(s.platform)) errors.push(`must use its ${p} id ${a}; list ${slug} in source.aliases instead`);
  }
  return errors;
}
