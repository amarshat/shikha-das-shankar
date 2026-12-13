// Publication policy. Everything the public site shows is decided here, from an
// allowlist, before any page is generated. Hiding something in a template is
// never the safeguard: if this module does not put it on a Story, it does not
// reach the built site.

import type { Genre, Medium, PrintLayout, TopicSlug } from './taxonomy';

export type SourceCollection = 'journal' | 'published' | 'archive';

export interface RawEntry {
  collection: SourceCollection;
  id: string;
  data: Record<string, any>;
  body?: string;
  /** True for local-only files under private/. Never part of a public build. */
  isPrivate?: boolean;
}

export interface Story {
  slug: string;
  collection: SourceCollection;
  entryId: string;
  title: string;
  description: string;
  medium: Medium;
  genre: Genre;
  topics: TopicSlug[];
  publication: string;
  /** Byline as originally printed, when it differs from her name today. */
  originalByline?: string;
  date?: Date;
  /** Shown instead of a date when only the year is known. */
  year?: string;
  /** The original publication's page, safe to show to anyone. */
  url?: string;
  deck?: string;
  kicker?: string;
  subject?: string;
  firstLine?: string;
  pullQuote?: string;
  series?: string;
  layout?: PrintLayout;
  cover?: string;
  coverAlt?: string;
  coverCredit?: string;
  /** Present only when the scan is cleared for public display. */
  scan?: string;
  scanAlt?: string;
  /** Who took the photographs visible in the clipping, as the paper credited them. */
  scanCredit?: string;
  /** The boxed summary some newspaper stories carried beside the text. */
  sidebarTitle?: string;
  sidebarPoints: string[];
  /** Whether the full text may be read on this site. */
  canRead: boolean;
  featured: boolean;
  featuredOrder?: number;
  isDraft: boolean;
  isPrivate: boolean;
}

export interface PolicyOptions {
  /** Local preview of unpublished entries. Never set for a public build. */
  showDrafts?: boolean;
  /** Local preview of files under private/. Never set for a public build. */
  includePrivate?: boolean;
}

const hasText = (value?: string) => typeof value === 'string' && value.trim().length > 0;

/** May this entry appear anywhere on the site? */
export function isVisible(entry: RawEntry, options: PolicyOptions = {}): boolean {
  if (entry.isPrivate && !options.includePrivate) return false;
  if (entry.data.published === true) return true;
  return options.showDrafts === true;
}

/** May the full text be read on this site? */
export function canReadHere(entry: RawEntry): boolean {
  if (!hasText(entry.body)) return false;
  // Her own writing for this site needs no further clearance.
  if (entry.collection === 'journal') return true;
  // Anything first published elsewhere needs the right to republish, recorded explicitly.
  return entry.data.fullTextCleared === true;
}

/** May the original clipping be shown? */
export function canShowScan(entry: RawEntry): boolean {
  return entry.collection === 'archive' && hasText(entry.data.scan) && entry.data.scanCleared === true;
}

/** May the photograph that ran with a print story be shown? */
export function canShowCover(entry: RawEntry): boolean {
  if (!hasText(entry.data.cover)) return false;
  if (entry.collection === 'archive') return entry.data.photosCleared === true;
  return true;
}

export function toStory(entry: RawEntry): Story {
  const d = entry.data;
  const medium: Medium =
    entry.collection === 'journal' ? 'journal' : entry.collection === 'published' ? 'digital' : d.medium;
  const cover = canShowCover(entry);
  const scan = canShowScan(entry);

  return {
    slug: entry.id,
    collection: entry.collection,
    entryId: entry.id,
    title: d.title,
    description: d.description,
    medium,
    genre: d.genre,
    topics: d.topics ?? [],
    publication:
      entry.collection === 'journal' ? d.firstPublishedIn || 'Journal' : d.publication,
    originalByline: d.originalByline || undefined,
    date: d.date instanceof Date && !Number.isNaN(d.date.getTime()) ? d.date : undefined,
    year: d.year || undefined,
    url: entry.collection === 'journal' ? d.firstPublishedUrl || undefined : d.url || undefined,
    deck: d.deck || undefined,
    kicker: d.kicker || undefined,
    subject: d.subject || undefined,
    firstLine: d.firstLine || undefined,
    pullQuote: d.pullQuote || undefined,
    series: d.series || undefined,
    layout: entry.collection === 'archive' ? d.layout : undefined,
    cover: cover ? d.cover : undefined,
    coverAlt: cover ? d.coverAlt || undefined : undefined,
    coverCredit: cover ? d.coverCredit || undefined : undefined,
    scan: scan ? d.scan : undefined,
    scanAlt: scan ? d.scanAlt || undefined : undefined,
    scanCredit: scan ? d.scanCredit || undefined : undefined,
    sidebarTitle: d.sidebarTitle || undefined,
    sidebarPoints: Array.isArray(d.sidebarPoints) ? d.sidebarPoints.filter(Boolean) : [],
    canRead: canReadHere(entry),
    featured: d.featured === true,
    featuredOrder: typeof d.featuredOrder === 'number' ? d.featuredOrder : undefined,
    isDraft: d.published !== true,
    isPrivate: entry.isPrivate === true,
  };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** A sortable moment for a story: its date, or whatever "April 2010" or "2007" tells us. */
export function sortTime(story: Pick<Story, 'date' | 'year'>): number | undefined {
  if (story.date) return story.date.getTime();
  const year = story.year?.match(/\b(1[89]|20)\d{2}\b/)?.[0];
  if (!year) return undefined;
  const month = MONTHS.findIndex((name) => story.year!.toLowerCase().includes(name));
  return Date.UTC(Number(year), month < 0 ? 0 : month, 1);
}

/** Newest first. Undated work is never hidden: it follows, in alphabetical order. */
export function byRecency(a: Story, b: Story): number {
  const ta = sortTime(a);
  const tb = sortTime(b);
  if (ta !== undefined && tb !== undefined && ta !== tb) return tb - ta;
  if (ta !== undefined && tb === undefined) return -1;
  if (ta === undefined && tb !== undefined) return 1;
  return a.title.localeCompare(b.title);
}

/**
 * Turn raw entries into the public catalogue.
 * A private file replaces the public entry with the same slug in private preview only.
 */
export function buildCatalogue(entries: RawEntry[], options: PolicyOptions = {}): Story[] {
  const visible = entries.filter((entry) => isVisible(entry, options));
  const bySlug = new Map<string, RawEntry>();

  for (const entry of visible) {
    const existing = bySlug.get(entry.id);
    if (!existing) {
      bySlug.set(entry.id, entry);
    } else if (entry.isPrivate && !existing.isPrivate) {
      bySlug.set(entry.id, entry);
    } else if (existing.isPrivate && !entry.isPrivate) {
      // keep the private override
    } else {
      throw new Error(
        `Two pieces share the address "${entry.id}" (${existing.collection} and ${entry.collection}). ` +
          'Rename one of the files so every piece has its own address.',
      );
    }
  }

  return [...bySlug.values()].map(toStory).sort(byRecency);
}

export function featuredStories(stories: Story[]): Story[] {
  return stories
    .filter((story) => story.featured)
    .sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99) || byRecency(a, b));
}
