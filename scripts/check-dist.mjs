// Inspects the built site, the files that will actually be published, rather
// than trusting the templates. Fails the build if anything unpublished,
// private or uncleared has leaked, or if an internal link is broken.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { readCollection, root } from './content-files.mjs';

const dist = path.join(root, process.argv[2] ?? 'dist');
if (!existsSync(dist)) {
  console.error(`No built site at ${dist}. Run "npm run build" first.`);
  process.exit(1);
}

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

const files = walk(dist);
const textFiles = files.filter((file) => /\.(html|xml|json|txt|js|css)$/.test(file));
const texts = textFiles.map((file) => ({ file: path.relative(dist, file), text: readFileSync(file, 'utf8') }));
const failures = [];
const fail = (message) => failures.push(message);
const squash = (value) => value.replace(/\s+/g, ' ').trim();
const escaped = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Report one line per problem, naming the first few files, instead of one line per file.
const found = (label, test) => {
  const hits = texts.filter(test).map(({ file }) => file);
  if (!hits.length) return;
  const more = hits.length > 3 ? ` and ${hits.length - 3} more` : '';
  fail(`${label} in ${hits.slice(0, 3).join(', ')}${more}`);
};

// 1. Nothing that should stay private.
const FORBIDDEN = ['drive.google.com', 'docs.google.com', 'mail.google.com', 'Private preview on this computer'];
for (const needle of FORBIDDEN) found(`"${needle}" appears`, ({ text }) => text.includes(needle));
if (existsSync(path.join(dist, 'private'))) fail('A private/ folder was copied into the site');

// 2. Drafts leave no trace: no page, no mention in any list, feed, sitemap or search data.
const writing = ['journal', 'published', 'archive'].flatMap((name) => readCollection(name));
const publishedTitles = new Set(writing.filter((e) => e.data?.published === true).map((e) => squash(String(e.data.title))));
for (const entry of writing) {
  if (!entry.data) continue;
  const page = path.join(dist, 'writing', entry.slug, 'index.html');
  if (entry.data.published !== true) {
    if (existsSync(page)) fail(`Draft "${entry.slug}" has a public page`);
    found(`Draft "${entry.slug}" is linked`, ({ text }) => text.includes(`/writing/${entry.slug}/`));
    const title = squash(String(entry.data.title ?? ''));
    if (title.length > 12 && !publishedTitles.has(title)) {
      found(`Draft title "${title}" appears`, ({ text }) => text.includes(title) || text.includes(escaped(title)));
    }
    continue;
  }
  if (!existsSync(page)) {
    fail(`Published piece "${entry.slug}" has no page`);
    continue;
  }

  // 3. Rights gates: uncleared text, scans and photographs are absent from the output.
  const needsClearance = entry.collection !== 'journal';
  const body = squash(entry.body ?? '').replace(/[*_#>`\[\]]/g, '');
  if (needsClearance && entry.data.fullTextCleared !== true && body.length > 200) {
    const sample = body.slice(80, 160);
    found(`Uncleared text of "${entry.slug}" appears`, ({ text }) => squash(text).includes(sample));
  }
  for (const [field, gate] of [['scan', 'scanCleared'], ['cover', 'photosCleared']]) {
    if (entry.collection !== 'archive' || !entry.data[field] || entry.data[gate] === true) continue;
    found(`Uncleared ${field} of "${entry.slug}" is referenced`, ({ text }) => text.includes(entry.data[field]));
  }
}

const episodes = readCollection('podcasts');
for (const episode of episodes) {
  if (episode.data?.published === true) continue;
  const title = squash(String(episode.data?.title ?? ''));
  if (title.length > 12) found(`Unpublished episode "${title}" appears`, ({ text }) => text.includes(title));
}

// Every upload that reached the site is used by a published page. Photographs
// belonging to drafts, and scans that are not cleared, must have been left out.
const uploadsDir = path.join(dist, 'uploads');
const everyText = texts.map(({ text }) => text).join('\n');
for (const file of files.filter((f) => f.startsWith(uploadsDir + path.sep))) {
  const relative = path.relative(uploadsDir, file).split(path.sep).join('/');
  if (!everyText.includes(`/uploads/${relative}`) && !everyText.includes(`/uploads/${encodeURI(relative)}`)) {
    fail(`uploads/${relative} is in the built site but no published page uses it`);
  }
}

// The review copy is added after this check and must not be present yet.
if (existsSync(path.join(dist, 'review'))) fail('A review copy is already inside the site. Run this check before "npm run build:review".');

// 4. Every internal link and image resolves to a real file.
const html = texts.filter(({ file }) => file.endsWith('.html'));
const base = (html.find(({ file }) => file === 'index.html')?.text.match(/<link rel="icon" href="([^"]*)favicon\.svg"/)?.[1] ?? '/');
let checked = 0;
for (const { file, text } of html) {
  for (const match of text.matchAll(/(?:href|src)="([^"#?]+)(?:[#?][^"]*)?"/g)) {
    const target = match[1];
    if (/^(https?:|mailto:|tel:|data:)/.test(target) || !target.startsWith('/')) continue;
    if (!target.startsWith(base)) {
      fail(`${file} links to "${target}", which is outside the site's base path "${base}"`);
      continue;
    }
    const local = decodeURIComponent(target.slice(base.length));
    const candidate = path.join(dist, local);
    const ok = existsSync(candidate) && (statSync(candidate).isFile() || existsSync(path.join(candidate, 'index.html')));
    if (!ok) fail(`${file} links to "${target}", which does not exist in the built site`);
    checked += 1;
  }
}

// 5. The review build must not be indexed unless launch has been switched on.
if (process.env.ALLOW_INDEXING !== '1') {
  const open = html.filter(({ text }) => !text.includes('noindex')).map(({ file }) => file);
  if (open.length) fail(`${open.length} page(s) are missing the noindex tag while indexing is switched off, for example ${open[0]}`);
}

if (failures.length) {
  for (const message of [...new Set(failures)]) console.error(`  fail  ${message}`);
  console.error(`\n${new Set(failures).size} problem(s) in the built site.`);
  process.exit(1);
}
console.log(`Built site looks right: ${html.length} pages, ${checked} internal links, no drafts, no private or uncleared material.`);
