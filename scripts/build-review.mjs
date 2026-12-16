// Builds the review copy of the site: the same pages, with drafts included,
// published under an address that contains a long secret key. Shikha opens
// that address to read a draft as it will appear, before she publishes it.
//
// The key comes from the REVIEW_KEY environment variable (a repository secret
// in GitHub Actions). Without it, nothing is built and the public site is
// unaffected.
//
// The review copy is unlisted, not locked: anyone who has the address can
// read it. It is never linked from the public site, never listed in the
// sitemap, and asks search engines not to index it.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** A key must be long and URL-safe, so it cannot be guessed and cannot alter the path. */
export function isValidKey(key) {
  return typeof key === 'string' && /^[A-Za-z0-9_-]{24,64}$/.test(key);
}

/** Where the review copy lives, relative to the site's own base path. */
export function reviewPath(base, key) {
  const clean = `/${String(base ?? '').replace(/^\/+|\/+$/g, '')}`.replace(/\/$/, '');
  return `${clean}/review/${key}`;
}

function main() {
  const key = process.env.REVIEW_KEY;
  if (!key) {
    console.log('No REVIEW_KEY is set, so no review copy was built.');
    return;
  }
  if (!isValidKey(key)) {
    console.error('REVIEW_KEY must be 24 to 64 characters, using only letters, numbers, hyphens and underscores.');
    process.exit(1);
  }
  const dist = path.join(root, 'dist');
  if (!existsSync(dist)) {
    console.error('Build the public site first (npm run build).');
    process.exit(1);
  }

  const base = process.env.BASE_PATH || '/';
  const out = path.join(root, 'dist-review');
  rmSync(out, { recursive: true, force: true });

  const result = spawnSync('npx', ['astro', 'build', '--outDir', out, '--silent'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, REVIEW_BUILD: '1', ALLOW_INDEXING: '', BASE_PATH: reviewPath(base, key) },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);

  // No feed and no sitemap for the review copy: nothing should advertise it.
  for (const name of ['sitemap-index.xml', 'sitemap-0.xml', 'journal.xml', 'robots.txt']) {
    rmSync(path.join(out, name), { force: true });
  }

  // Drafts must never reach a search engine, even after the public site is launched.
  const pages = readdirSync(out, { recursive: true }).filter((file) => String(file).endsWith('.html'));
  const open = pages.filter((file) => !readFileSync(path.join(out, String(file)), 'utf8').includes('noindex'));
  if (open.length) {
    console.error(`${open.length} page(s) of the review copy are missing the noindex tag, for example ${open[0]}.`);
    process.exit(1);
  }

  const target = path.join(dist, 'review', key);
  rmSync(path.join(dist, 'review'), { recursive: true, force: true });
  mkdirSync(path.dirname(target), { recursive: true });
  cpSync(out, target, { recursive: true });
  rmSync(out, { recursive: true, force: true });
  console.log('Review copy built. It is served under /review/<key>/ below the site address.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
