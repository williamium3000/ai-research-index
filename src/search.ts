// Search over papers that are in the index but have no post yet. Pure functions.
export type PaperRow = [id: string, chunk: number, title: string, authors: string[], categories: string[], date: string, url: string];
export interface Paper { id: string; day: string; chunk: number; title: string; authors: string[]; categories: string[]; date: string; url: string }

export const toPaper = (day: string, [id, chunk, title, authors, categories, date, url]: PaperRow): Paper => ({ id, day, chunk, title, authors, categories, date, url });
export const words = (q: string) => q.toLowerCase().split(/[\s#]+/).filter(Boolean);

/** Every word must match. Titles count twice. Short words such as "lora" must start a word, or they would match "exploration". */
export function searchPapers(papers: Paper[], q: string, from = ''): Paper[] {
  const tests = words(q).map((w) => {
    if (w.length > 4 || !/^[a-z0-9]+$/.test(w)) return (s: string) => s.includes(w);
    const re = new RegExp(`(?<![a-z0-9])${w}`);
    return (s: string) => re.test(s);
  });
  if (!tests.length) return [];
  const hits: { p: Paper; s: number }[] = [];
  for (const p of papers) {
    if (p.date < from) continue;
    const title = p.title.toLowerCase();
    const rest = `${p.authors.join('\n')}\n${p.categories.join('\n')}\n${p.id}`.toLowerCase();
    let s = 0;
    for (const has of tests) {
      const hit = has(title) ? 2 : has(rest) ? 1 : 0;
      if (!hit) {
        s = 0;
        break;
      }
      s += hit;
    }
    if (s) hits.push({ p, s });
  }
  return hits.sort((a, b) => b.s - a.s || (a.p.date < b.p.date ? 1 : a.p.date > b.p.date ? -1 : 0)).map((h) => h.p);
}
