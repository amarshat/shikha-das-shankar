// Photographs uploaded through the CMS arrive at whatever size the camera or
// phone produced. After the build, shrink any oversized upload in the output
// folder (never the source file) so pages stay fast. URLs do not change.
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const MAX_WIDTH = 2000;
const TOUCH_ABOVE_BYTES = 350 * 1024;

async function* files(dir) {
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(full);
    else yield full;
  }
}

export default function shrinkUploads() {
  return {
    name: 'shrink-uploads',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        let sharp;
        try {
          sharp = (await import('sharp')).default;
        } catch {
          logger.warn('sharp is not available, uploads were left at their original size');
          return;
        }
        const root = path.join(fileURLToPath(dir), 'uploads');
        let changed = 0;
        for await (const file of files(root)) {
          const ext = path.extname(file).toLowerCase();
          if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;
          if ((await stat(file)).size < TOUCH_ABOVE_BYTES) continue;
          try {
            const input = await readFile(file);
            let image = sharp(input).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true });
            if (ext === '.png') image = image.png({ compressionLevel: 9 });
            else if (ext === '.webp') image = image.webp({ quality: 80 });
            else image = image.jpeg({ quality: 80, mozjpeg: true });
            const output = await image.toBuffer();
            if (output.length < input.length) {
              await writeFile(file, output);
              changed += 1;
            }
          } catch (error) {
            logger.warn(`could not optimise ${path.basename(file)}: ${error.message}`);
          }
        }
        if (changed) logger.info(`optimised ${changed} uploaded image${changed === 1 ? '' : 's'}`);
      },
    },
  };
}
