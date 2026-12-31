// 把 posts 分支检出到 .posts/，供本地开发使用。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const git = (...args) => execFileSync('git', args, { stdio: 'inherit' });
git('fetch', '--depth=1', 'origin', '+refs/heads/posts:refs/remotes/origin/posts');
if (fs.existsSync('.posts/.git')) git('-C', '.posts', 'checkout', '--detach', 'origin/posts');
else git('worktree', 'add', '--detach', '.posts', 'origin/posts');
