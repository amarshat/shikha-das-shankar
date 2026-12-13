// Everything in public/uploads is copied into the built site, including
// photographs that belong to drafts and scans that are not cleared for
// publication. After a public build, remove every uploaded file that no
// published page actually uses, so an unpublished photograph cannot be
// fetched by guessing its address. The source files are never touched.
import { readdir, readFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

async function walk(dir) {
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const nested = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)])),
  );
  return nested.flat();
}

/** Upload paths (relative to the uploads folder) mentioned anywhere in the given texts. */
export function referencedUploads(texts) {
  const used = new Set();
  for (const text of texts) {
    for (const match of text.matchAll(/\/uploads\/([^"'\s)<>?#\\]+)/g)) {
      used.add(match[1]);
      try {
        used.add(decodeURIComponent(match[1]));
      } catch {
        // not a valid escape sequence, the literal form is already recorded
      }
    }
  }
  return used;
}

export default function pruneUploads({ enabled = true } = {}) {
  return {
    name: 'prune-uploads',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        if (!enabled) return;
        const root = fileURLToPath(dir);
        const uploads = path.join(root, 'uploads');
        const all = await walk(root);
        const texts = await Promise.all(
          all.filter((file) => /\.(html|xml|css|js|json|txt)$/.test(file)).map((file) => readFile(file, 'utf8')),
        );
        const used = referencedUploads(texts);
        let removed = 0;
        for (const file of all) {
          if (!file.startsWith(uploads + path.sep)) continue;
          const relative = path.relative(uploads, file).split(path.sep).join('/');
          if (used.has(relative)) continue;
          await rm(file);
          removed += 1;
        }
        if (removed) logger.info(`left out ${removed} uploaded file${removed === 1 ? '' : 's'} not used by any published page`);
      },
    },
  };
}
