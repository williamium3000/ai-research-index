// 用法：npm run validate -- <posts 分支目录> [--remote-media]
import { loadPosts, loadSignals, printProblems } from './lib/posts.mjs';

const args = process.argv.slice(2);
const root = args.find((a) => !a.startsWith('--')) ?? '.posts';
const { posts, problems } = loadPosts(root, { remoteMedia: args.includes('--remote-media') || Boolean(process.env.MEDIA_BASE) });
for (const day of new Set(posts.map((p) => p.day))) problems.push(...loadSignals(root, day).problems);
printProblems(problems);
const errors = problems.filter((p) => p.level === 'error').length;
console.log(`${posts.length} 篇可发布，${errors} 个错误，${problems.length - errors} 个警告`);
process.exitCode = errors ? 1 : 0;
