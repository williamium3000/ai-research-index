// Checks that this folder is an exact copy of the original on the posts branch of ai-research-index.
// Usage: node checksums.mjs            compare with the original on GitHub
//        node checksums.mjs <folder>   compare with another copy on disk
//        node checksums.mjs --local    compare with this folder's own checksums.json
//        node checksums.mjs --write    update checksums.json; only after editing the original
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGINAL = 'https://raw.githubusercontent.com/williamium3000/ai-research-index/posts/format/checksums.json';
const LIST = 'checksums.json';
const here = path.dirname(fileURLToPath(import.meta.url));

function hash(dir) {
  const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith('.') && f.name !== LIST);
  const names = files.map((f) => path.relative(dir, path.join(f.parentPath, f.name)).split(path.sep).join('/')).sort();
  return Object.fromEntries(names.map((n) => [n, createHash('sha256').update(fs.readFileSync(path.join(dir, n))).digest('hex')]));
}

async function original(from) {
  if (from === '--local') return JSON.parse(fs.readFileSync(path.join(here, LIST), 'utf8'));
  if (from) return hash(path.resolve(from));
  const r = await fetch(ORIGINAL);
  if (!r.ok) throw new Error(`${r.status} ${ORIGINAL}`);
  return r.json();
}

const mine = hash(here);
const arg = process.argv[2];
if (arg === '--write') {
  fs.writeFileSync(path.join(here, LIST), `${JSON.stringify(mine, null, 1)}\n`);
  console.log(`${Object.keys(mine).length} files written to ${LIST}`);
} else {
  const theirs = await original(arg);
  const names = [...new Set([...Object.keys(theirs), ...Object.keys(mine)])].sort();
  const different = names.filter((n) => mine[n] !== theirs[n]);
  for (const n of different) console.log(`${!mine[n] ? 'missing' : !theirs[n] ? 'extra  ' : 'changed'} ${n}`);
  console.log(different.length ? `${different.length} of ${names.length} files differ` : `identical, ${names.length} files`);
  process.exitCode = different.length ? 1 : 0;
}
