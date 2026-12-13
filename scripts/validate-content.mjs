// Checks the content before a build, and explains problems in plain words.
// The build itself validates each file's fields. This script adds the checks
// that span files: clashing addresses, missing photographs, missing
// descriptions for photographs, and choices that are not on the list.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { COLLECTIONS, readCollection, relative, root } from './content-files.mjs';

const taxonomy = readFileSync(path.join(root, 'src/lib/taxonomy.ts'), 'utf8');
const listOf = (name) => {
  const block = taxonomy.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const`));
  return block ? [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];
};
const TOPICS = listOf('TOPIC_SLUGS');
const GENRES = listOf('GENRES');
const LAYOUTS = listOf('PRINT_LAYOUTS');

const errors = [];
const warnings = [];
const problem = (entry, message) => errors.push(`${relative(entry.file)}: ${message}`);
const note = (entry, message) => warnings.push(`${relative(entry.file)}: ${message}`);

const isBlank = (value) => value === undefined || value === null || value === '';
const isLink = (value) => typeof value === 'string' && /^https?:\/\/\S+$/.test(value);
const imageExists = (value) => existsSync(path.join(root, 'public', value.replace(/^\//, '')));

const entries = COLLECTIONS.flatMap((name) => readCollection(name));
const seen = new Map();

for (const entry of entries) {
  if (entry.error) {
    problem(entry, entry.error);
    continue;
  }
  const d = entry.data;

  if (isBlank(d.title)) problem(entry, 'It needs a title.');
  if (isBlank(d.description)) problem(entry, 'It needs a short summary.');

  // One address per piece of writing, across all three kinds.
  if (entry.collection !== 'podcasts') {
    const other = seen.get(entry.slug);
    if (other) problem(entry, `It would have the same web address as ${relative(other.file)}. Rename one of the two files.`);
    else seen.set(entry.slug, entry);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(entry.slug)) problem(entry, 'The file name should use only lower-case letters, numbers and hyphens.');
  }

  for (const topic of d.topics ?? []) {
    if (!TOPICS.includes(topic)) problem(entry, `"${topic}" is not one of the subjects (${TOPICS.join(', ')}).`);
  }
  if (!isBlank(d.genre) && !GENRES.includes(d.genre)) problem(entry, `"${d.genre}" is not one of the forms (${GENRES.join(', ')}).`);
  if (!isBlank(d.layout) && !LAYOUTS.includes(d.layout)) problem(entry, `"${d.layout}" is not one of the page layouts (${LAYOUTS.join(', ')}).`);

  if (!isBlank(d.date) && Number.isNaN(new Date(d.date).getTime())) problem(entry, `The date "${d.date}" is not a date.`);
  if (entry.collection === 'journal' && isBlank(d.date)) problem(entry, 'A journal piece needs a date.');

  for (const field of ['url', 'firstPublishedUrl']) {
    if (!isBlank(d[field]) && !isLink(d[field])) problem(entry, `The link in "${field}" should be a full web address starting with https://`);
  }
  if ((entry.collection === 'published' || entry.collection === 'podcasts') && isBlank(d.url)) problem(entry, 'It needs a link to the original.');

  for (const field of ['cover', 'scan']) {
    if (isBlank(d[field])) continue;
    if (!String(d[field]).startsWith('/uploads/')) problem(entry, `The ${field} should be a photograph chosen from the uploads, not "${d[field]}".`);
    else if (!imageExists(d[field])) problem(entry, `The ${field} "${d[field]}" cannot be found in public/uploads.`);
  }
  if (!isBlank(d.cover) && isBlank(d.coverAlt)) note(entry, 'The cover photograph has no description for readers who cannot see it.');

  for (const match of entry.body.matchAll(/!\[([^\]]*)\]\((\/uploads\/[^)\s]+)/g)) {
    if (!imageExists(match[2])) problem(entry, `The photograph "${match[2]}" used in the text cannot be found in public/uploads.`);
    if (!match[1].trim()) note(entry, `The photograph "${match[2]}" in the text has no description.`);
  }

  if (entry.collection === 'journal' && d.published === true && !entry.body.trim()) problem(entry, 'It is marked as published but has no text yet.');

  if (entry.collection === 'archive') {
    if (!['newspaper', 'magazine'].includes(d.medium)) problem(entry, 'Choose newspaper or magazine as the medium.');
    if (entry.body.trim() && d.fullTextCleared !== true) {
      note(entry, 'It has full text saved but republication is not confirmed, so the text will not be shown. The text is still stored in the public repository.');
    }
    if (d.scanCleared === true && isBlank(d.scan)) note(entry, 'The scan is marked as cleared but no scan is attached.');
  }
}

for (const message of warnings) console.warn(`  note   ${message}`);
for (const message of errors) console.error(`  error  ${message}`);
console.log(`\nChecked ${entries.length} content files: ${errors.length} error(s), ${warnings.length} note(s).`);
if (errors.length) process.exit(1);
