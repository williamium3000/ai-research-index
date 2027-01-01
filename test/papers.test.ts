import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPapers } from '../scripts/lib/papers.mjs';
import { searchPapers, toPaper, type PaperRow } from '../src/search.ts';

const paper = (n: number, over = {}) => ({ id: `arxiv-2701.0000${n}`, title: `Paper ${n}`, authors: ['Ada Byron'], date: '2027-01-01', categories: ['cs.AI'], url: 'https://arxiv.org/abs/1', abstract: `A${n}`, ...over });
function repo(files: Record<string, unknown[]>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'index-'));
  for (const [day, lines] of Object.entries(files)) {
    const f = path.join(root, 'papers', day.slice(0, 4), `${day}.jsonl`);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
  }
  return root;
}

test('reads the index newest first and leaves out written papers, repeats and bad lines', () => {
  const root = repo({
    '2026-12-31': [paper(1), paper(2)],
    '2027-01-01': [paper(2), 'broken', paper(3), paper(4, { url: 'javascript:alert(1)' }), paper(5, { title: 3 })],
  });
  const { days, problems } = loadPapers(root, new Set(['arxiv-2701.00001']));
  assert.deepEqual(days.map((d) => [d.day, d.rows.map((r) => r[0])]), [['2027-01-01', ['arxiv-2701.00003']], ['2026-12-31', ['arxiv-2701.00002']]]);
  assert.deepEqual(days[1].chunks, [{ 'arxiv-2701.00002': 'A2' }]);
  assert.equal(problems.length, 3);
  assert.deepEqual(loadPapers(os.tmpdir() + '/none', new Set()), { days: [], problems: [] });
});

test("a paper's abstract stays in the same file when others get a post", () => {
  const many = Array.from({ length: 45 }, (_, i) => paper(0, { id: `arxiv-2701.${10000 + i}`, abstract: `A${i}` }));
  const { days } = loadPapers(repo({ '2027-01-01': many }), new Set(many.slice(0, 25).map((p) => p.id)));
  const last = days[0].rows.at(-1)!;
  assert.equal(last[1], 2);
  assert.equal(days[0].chunks[2][last[0] as string], 'A44');
});

test('search needs every word, ranks titles first and honours the range', () => {
  const rows: PaperRow[] = [
    ['a', 0, 'World models for robots', ['Carl Xu'], ['cs.RO'], '2027-01-01', 'u'],
    ['b', 0, 'RL with world models', ['Ada Byron'], ['cs.LG'], '2026-12-30', 'u'],
    ['c', 0, 'A survey', ['Robots Smith'], ['cs.RO'], '2027-01-01', 'u'],
  ];
  const all = rows.map((r) => toPaper('2027-01-01', r));
  const ids = (q: string, from?: string) => searchPapers(all, q, from).map((p) => p.id).join();
  assert.equal(ids('robots'), 'a,c');
  assert.equal(ids('RL'), 'b', 'short words match only at the start of a word');
  assert.equal(ids('world models'), 'a,b');
  assert.equal(searchPapers([toPaper('d', ['d', 0, 'Exploration', [], [], '2027-01-01', 'u'])], 'LoRA').length, 0);
  assert.equal(ids('world byron'), 'b');
  assert.equal(ids('world', '2027-01-01'), 'a');
  assert.equal(ids('cs.ro'), 'a,c');
  assert.equal(ids('(['), '');
  assert.equal(ids(' '), '');
});
