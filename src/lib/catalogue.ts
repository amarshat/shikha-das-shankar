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
