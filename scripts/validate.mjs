// Usage: npm run validate -- <posts branch directory> [--remote-media]
import { loadPosts, loadSignals, printProblems } from './lib/posts.mjs';

const args = process.argv.slice(2);
const root = args.find((a) => !a.startsWith('--')) ?? '.posts';
const { posts, problems } = loadPosts(root, { remoteMedia: args.includes('--remote-media') || Boolean(process.env.MEDIA_BASE) });
for (const day of new Set(posts.map((p) => p.day))) problems.push(...loadSignals(root, day).problems);
printProblems(problems);
const errors = problems.filter((p) => p.level === 'error').length;
console.log(`${posts.length} publishable, ${errors} errors, ${problems.length - errors} warnings`);
process.exitCode = errors ? 1 : 0;
