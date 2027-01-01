// Checks out the posts and index branches into .posts/ and .index/ for local development.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const git = (...args) => execFileSync('git', args, { stdio: 'inherit' });
for (const branch of ['posts', 'index']) {
  git('fetch', '--depth=1', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`);
  if (fs.existsSync(`.${branch}/.git`)) git('-C', `.${branch}`, 'checkout', '--detach', `origin/${branch}`);
  else git('worktree', 'add', '--detach', `.${branch}`, `origin/${branch}`);
}
