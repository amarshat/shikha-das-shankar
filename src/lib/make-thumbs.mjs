// Clipping scans are large so they can be read at full size. Lists and cards
// only need a small version. After the build, write a 900px copy of every
// uploaded picture to uploads/_thumbs/. Unused ones are removed again by
// prune-uploads. Source files are never touched.
import { mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const WIDTH = 900;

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

/** The address of the small copy of an upload, e.g. /uploads/a/b.png -> /uploads/_thumbs/a/b.jpg */
export function thumbPath(upload) {
  const match = /^\/uploads\/(.+)\.(jpe?g|png|webp)$/i.exec(upload ?? '');
  return match ? `/uploads/_thumbs/${match[1]}.jpg` : upload;
}

export default function makeThumbs() {
  return {
    name: 'make-thumbs',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        let sharp;
        try {
          sharp = (await import('sharp')).default;
        } catch {
          logger.warn('sharp is not available, so no small copies of the uploads were made');
          return;
        }
        const uploads = path.join(fileURLToPath(dir), 'uploads');
        const thumbs = path.join(uploads, '_thumbs');
        let made = 0;
        for (const file of await walk(uploads)) {
          if (file.startsWith(thumbs + path.sep) || !/\.(jpe?g|png|webp)$/i.test(file)) continue;
          const relative = path.relative(uploads, file).replace(/\.[^.]+$/, '.jpg');
          const out = path.join(thumbs, relative);
          await mkdir(path.dirname(out), { recursive: true });
          try {
            await sharp(file).rotate().resize({ width: WIDTH, withoutEnlargement: true }).jpeg({ quality: 74, mozjpeg: true }).toFile(out);
            made += 1;
          } catch (error) {
            logger.warn(`could not make a small copy of ${path.basename(file)}: ${error.message}`);
          }
        }
        if (made) logger.info(`made ${made} small copies of uploads`);
      },
    },
  };
}
