import { getCollection, getEntry } from 'astro:content';
import { buildCatalogue, featuredStories, type RawEntry, type Story } from './policy';

// A normal build shows published work only. Drafts appear in three places:
// local development, a local build that asks for them, and the review copy
// of the site that the author reads before publishing (see scripts/build-review.mjs).
const isReview = process.env.REVIEW_BUILD === '1';
const showDrafts = import.meta.env.DEV || process.env.SHOW_DRAFTS === '1' || isReview;
const includePrivate = process.env.PRIVATE_PREVIEW === '1';

let cache: Story[] | undefined;

export async function getStories(): Promise<Story[]> {
  if (cache && !import.meta.env.DEV) return cache;
  const raw: RawEntry[] = [];
  for (const collection of ['journal', 'published', 'archive'] as const) {
    for (const entry of await getCollection(collection)) {
      raw.push({ collection, id: entry.id, data: entry.data, body: entry.body });
    }
  }
  if (includePrivate) {
    // @ts-ignore the collection exists only in private preview
    for (const entry of await getCollection('archivePrivate')) {
      raw.push({ collection: 'archive', id: entry.id, data: entry.data, body: entry.body, isPrivate: true });
    }
  }
  cache = buildCatalogue(raw, { showDrafts, includePrivate });
  return cache;
}

export async function getFeatured(): Promise<Story[]> {
  return featuredStories(await getStories());
}

/** The Markdown entry behind a story, for rendering its body when policy allows. */
export async function getStoryEntry(story: Story) {
  if (!story.canRead) return undefined;
  const collection = story.isPrivate ? 'archivePrivate' : story.collection;
  // @ts-ignore archivePrivate is conditional
  return getEntry(collection, story.entryId);
}

/**
 * The opening of a story as plain text, for front-page style teasers.
 * Only for pieces whose full text may be read here; otherwise nothing.
 */
export async function getOpening(story: Story, maxLength = 420): Promise<string | undefined> {
  const entry = await getStoryEntry(story);
  const body: string = entry?.body ?? '';
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block && !/^(#|>|!\[|[-*] |\d+\. )/.test(block))
    .map((block) => block.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' '));
  let text = '';
  for (const paragraph of paragraphs) {
    if (text && text.length + paragraph.length > maxLength) break;
    text = text ? `${text} ${paragraph}` : paragraph;
    if (text.length >= maxLength * 0.6) break;
  }
  if (!text) return undefined;
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:\u2013\-]$/, '')}\u2026`;
}

export async function getEpisodes() {
  const episodes = await getCollection('podcasts', ({ data }) => data.published === true || showDrafts);
  return episodes.sort((a, b) => (b.data.date?.getTime() ?? 0) - (a.data.date?.getTime() ?? 0));
}

export async function getPage<T extends 'site' | 'home' | 'about' | 'lifeStories' | 'contact' | 'writing'>(name: T) {
  const [entry] = await getCollection(name);
  if (!entry) throw new Error(`Missing page content for "${name}" in src/content/pages/`);
  return entry;
}

export const previewMode = { showDrafts, includePrivate, isReview };
