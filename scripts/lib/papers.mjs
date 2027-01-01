// Reads the index branch: every new paper, written up or not. Its format is in that branch's README.
import fs from 'node:fs';
import path from 'node:path';

const CHUNK = 20; // abstracts per file: opening one paper should not download a whole day
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const strings = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const good = (p) =>
  p && typeof p.id === 'string' && ID.test(p.id) && typeof p.title === 'string' && p.title !== '' && strings(p.authors) && strings(p.categories) &&
  /^\d{4}-\d{2}-\d{2}$/.test(p.date) && typeof p.abstract === 'string' && typeof p.url === 'string' && /^https?:\/\//i.test(p.url);

/**
 * Returns { days, problems }, newest day first. A day is { day, rows, chunks }.
 * rows: [id, chunk, title, authors, categories, date, url] for search, without papers that have a post.
 * chunks: [{ <id>: abstract }]. A paper's chunk follows its line number, so it stays put when other papers get a post.
 */
export function loadPapers(root, written) {
  const base = path.join(root, 'papers');
  const problems = [];
  if (!fs.existsSync(base)) return { days: [], problems };
  const files = fs.readdirSync(base, { recursive: true }).map(String).filter((f) => /^\d{4}[\\/]\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort();
  const seen = new Set();
  const days = [];
  for (const f of files) {
    const rows = [];
    const chunks = [];
    fs.readFileSync(path.join(base, f), 'utf8').split('\n').forEach((line, n) => {
      if (!line.trim()) return;
      let p = null;
      try {
        p = JSON.parse(line);
      } catch { /* reported below */ }
      if (!good(p)) {
        problems.push({ file: `index/papers/${f}`, level: 'warning', message: `line ${n + 1} is not a valid paper and is left out` });
        return;
      }
      const key = p.id.toLowerCase();
      if (written.has(key) || seen.has(key)) return;
      seen.add(key);
      const chunk = Math.floor(n / CHUNK);
      rows.push([p.id, chunk, p.title, p.authors, p.categories, p.date, p.url]);
      (chunks[chunk] ??= {})[p.id] = p.abstract;
    });
    if (rows.length) days.push({ day: path.basename(f, '.jsonl'), rows, chunks });
  }
  return { days: days.reverse(), problems };
}
