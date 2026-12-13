// Shared by the content checks: read every Markdown content file and split
// its front matter from its body.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const COLLECTIONS = ['journal', 'published', 'archive', 'podcasts'];

export function readEntry(file) {
  const raw = readFileSync(file, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { file, data: null, body: raw, error: 'The file does not start with a settings block between --- lines.' };
  try {
    return { file, data: parse(match[1]) ?? {}, body: match[2] };
  } catch (error) {
    return { file, data: null, body: match[2], error: `The settings block could not be read: ${error.message}` };
  }
}

export function readCollection(name, base = path.join(root, 'src/content')) {
  const dir = path.join(base, name);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => ({ collection: name, slug: file.replace(/\.md$/, '').toLowerCase(), ...readEntry(path.join(dir, file)) }));
}

export const relative = (file) => path.relative(root, file);
