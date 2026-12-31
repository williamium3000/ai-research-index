// Checks out the posts branch into .posts/ for local development.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const git = (...args) => execFileSync('git', args, { stdio: 'inherit' });
git('fetch', '--depth=1', 'origin', '+refs/heads/posts:refs/remotes/origin/posts');
if (fs.existsSync('.posts/.git')) git('-C', '.posts', 'checkout', '--detach', 'origin/posts');
else git('worktree', 'add', '--detach', '.posts', 'origin/posts');
