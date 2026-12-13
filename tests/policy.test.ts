import { describe, expect, it } from 'vitest';
import {
  buildCatalogue,
  byRecency,
  canReadHere,
  canShowCover,
  canShowScan,
  featuredStories,
  isVisible,
  sortTime,
  toStory,
  type RawEntry,
} from '../src/lib/policy';

const entry = (overrides: Partial<RawEntry> & { data?: Record<string, any> } = {}): RawEntry => ({
  collection: 'archive',
  id: 'a-story',
  body: '',
  ...overrides,
  data: {
    title: 'A story',
    description: 'About something.',
    publication: 'Hindustan Times',
    medium: 'newspaper',
    genre: 'feature',
    topics: ['people-and-society'],
    published: true,
    ...overrides.data,
  },
});

const LONG_TEXT = 'The full text of an article as it was printed. '.repeat(10);

describe('visibility', () => {
  it('shows published entries', () => {
    expect(isVisible(entry())).toBe(true);
  });

  it('hides drafts from a normal build', () => {
    expect(isVisible(entry({ data: { published: false } }))).toBe(false);
  });

  it('treats a missing publication flag as a draft', () => {
    expect(isVisible(entry({ data: { published: undefined } }))).toBe(false);
  });

  it('shows drafts only when a local preview asks for them', () => {
    expect(isVisible(entry({ data: { published: false } }), { showDrafts: true })).toBe(true);
  });

  it('never shows private files in a normal build, published or not', () => {
    expect(isVisible(entry({ isPrivate: true }))).toBe(false);
    expect(isVisible(entry({ isPrivate: true }), { showDrafts: true })).toBe(false);
    expect(isVisible(entry({ isPrivate: true }), { includePrivate: true })).toBe(true);
  });

  it('keeps an unpublished record out of the catalogue even if it has a public-looking link', () => {
    const draft = entry({ collection: 'published', data: { published: false, url: 'https://example.com/story' } });
    expect(buildCatalogue([draft])).toEqual([]);
  });
});

describe('full text', () => {
  it('lets her own journal writing be read here', () => {
    expect(canReadHere(entry({ collection: 'journal', body: LONG_TEXT }))).toBe(true);
  });

  it('withholds print text until republication is confirmed', () => {
    expect(canReadHere(entry({ body: LONG_TEXT }))).toBe(false);
    expect(canReadHere(entry({ body: LONG_TEXT, data: { fullTextCleared: false } }))).toBe(false);
  });

  it('withholds text when the clearance flag is anything but true', () => {
    expect(canReadHere(entry({ body: LONG_TEXT, data: { fullTextCleared: 'yes' } }))).toBe(false);
    expect(canReadHere(entry({ body: LONG_TEXT, data: { fullTextCleared: 'pending' } }))).toBe(false);
  });

  it('shows print text once republication is confirmed', () => {
    expect(canReadHere(entry({ body: LONG_TEXT, data: { fullTextCleared: true } }))).toBe(true);
  });

  it('offers no reading view when clearance exists but there is no text', () => {
    expect(canReadHere(entry({ body: '   ', data: { fullTextCleared: true } }))).toBe(false);
  });

  it('applies the same gate to work published elsewhere online', () => {
    expect(canReadHere(entry({ collection: 'published', body: LONG_TEXT }))).toBe(false);
  });
});

describe('scans and photographs', () => {
  it('withholds a scan whose rights are pending', () => {
    const story = toStory(entry({ data: { scan: '/uploads/clip.jpg', scanCleared: false } }));
    expect(story.scan).toBeUndefined();
  });

  it('shows a scan only when it is cleared', () => {
    expect(canShowScan(entry({ data: { scan: '/uploads/clip.jpg', scanCleared: true } }))).toBe(true);
    expect(toStory(entry({ data: { scan: '/uploads/clip.jpg', scanCleared: true } })).scan).toBe('/uploads/clip.jpg');
  });

  it('gates each right separately: cleared text does not release the scan or the photograph', () => {
    const story = toStory(
      entry({
        body: LONG_TEXT,
        data: { fullTextCleared: true, scan: '/uploads/clip.jpg', cover: '/uploads/photo.jpg', coverCredit: 'Staff photographer' },
      }),
    );
    expect(story.canRead).toBe(true);
    expect(story.scan).toBeUndefined();
    expect(story.cover).toBeUndefined();
    expect(story.coverCredit).toBeUndefined();
  });

  it('withholds a print photograph whose use was denied', () => {
    expect(canShowCover(entry({ data: { cover: '/uploads/photo.jpg', photosCleared: false } }))).toBe(false);
  });

  it('shows a cover on her own journal writing without a separate gate', () => {
    expect(canShowCover(entry({ collection: 'journal', data: { cover: '/uploads/photo.jpg' } }))).toBe(true);
  });
});

describe('dates', () => {
  it('leaves an unknown date unknown', () => {
    const story = toStory(entry());
    expect(story.date).toBeUndefined();
    expect(story.year).toBeUndefined();
    expect(sortTime(story)).toBeUndefined();
  });

  it('ignores an invalid date instead of inventing one', () => {
    expect(toStory(entry({ data: { date: new Date('not a date') } })).date).toBeUndefined();
  });

  it('sorts by month and year when only those are known', () => {
    expect(sortTime({ year: 'April 2010' })).toBe(Date.UTC(2010, 3, 1));
    expect(sortTime({ year: '2007' })).toBe(Date.UTC(2007, 0, 1));
  });

  it('puts newest first and keeps undated work, in alphabetical order, at the end', () => {
    const stories = buildCatalogue([
      entry({ id: 'zebra' }),
      entry({ id: 'old', data: { title: 'Old', date: new Date('2006-07-27') } }),
      entry({ id: 'apple', data: { title: 'Apple' } }),
      entry({ id: 'new', data: { title: 'New', date: new Date('2026-10-30') } }),
      entry({ id: 'mid', data: { title: 'Mid', year: 'April 2010' } }),
    ]);
    expect(stories.map((story) => story.slug)).toEqual(['new', 'mid', 'old', 'zebra', 'apple']);
    expect(stories.slice(0, 3).map((story) => story.slug)).toEqual(['new', 'mid', 'old']);
    expect(stories.slice(3).map((story) => story.title)).toEqual(['A story', 'Apple']);
  });

  it('byRecency is stable for two undated stories', () => {
    const a = toStory(entry({ id: 'a', data: { title: 'Alpha' } }));
    const b = toStory(entry({ id: 'b', data: { title: 'Beta' } }));
    expect(byRecency(a, b)).toBeLessThan(0);
  });
});

describe('the catalogue', () => {
  it('refuses two pieces that would share a web address', () => {
    const a = entry({ collection: 'archive', id: 'same' });
    const b = entry({ collection: 'published', id: 'same', data: { url: 'https://example.com' } });
    expect(() => buildCatalogue([a, b])).toThrow(/share the address "same"/);
  });

  it('does not count a draft as a clash', () => {
    const live = entry({ id: 'same' });
    const draft = entry({ collection: 'journal', id: 'same', data: { published: false } });
    expect(buildCatalogue([live, draft])).toHaveLength(1);
  });

  it('keeps medium, form and subject independent', () => {
    const story = toStory(entry({ data: { medium: 'magazine', genre: 'profile', topics: ['technology-and-society', 'people-and-society'] } }));
    expect(story.medium).toBe('magazine');
    expect(story.genre).toBe('profile');
    expect(story.topics).toEqual(['technology-and-society', 'people-and-society']);
  });

  it('files online work as digital and her own essays as journal, whatever the entry says', () => {
    expect(toStory(entry({ collection: 'published', data: { medium: 'newspaper', url: 'https://example.com' } })).medium).toBe('digital');
    expect(toStory(entry({ collection: 'journal', data: { medium: 'magazine' } })).medium).toBe('journal');
  });

  it('carries the boxed summary, and the photo credit only with a cleared scan', () => {
    const data = { sidebarTitle: 'The plight', sidebarPoints: ['One', '', 'Two'], scan: '/uploads/clip.jpg', scanCredit: 'A Photographer/HT' };
    const held = toStory(entry({ data }));
    expect(held.sidebarPoints).toEqual(['One', 'Two']);
    expect(held.scanCredit).toBeUndefined();
    expect(toStory(entry({ data: { ...data, scanCleared: true } })).scanCredit).toBe('A Photographer/HT');
    expect(toStory(entry()).sidebarPoints).toEqual([]);
  });

  it('preserves the original byline', () => {
    expect(toStory(entry({ data: { originalByline: 'Shikha Das' } })).originalByline).toBe('Shikha Das');
  });

  it('lets a private file stand in for the public entry only in private preview', () => {
    const publicEntry = entry({ id: 'profile' });
    const privateEntry = entry({ id: 'profile', isPrivate: true, body: LONG_TEXT, data: { fullTextCleared: true } });

    const normal = buildCatalogue([publicEntry, privateEntry]);
    expect(normal).toHaveLength(1);
    expect(normal[0].canRead).toBe(false);
    expect(normal[0].isPrivate).toBe(false);

    const preview = buildCatalogue([publicEntry, privateEntry], { includePrivate: true });
    expect(preview).toHaveLength(1);
    expect(preview[0].canRead).toBe(true);
    expect(preview[0].isPrivate).toBe(true);
  });

  it('orders featured pieces by their position, then by date', () => {
    const stories = buildCatalogue([
      entry({ id: 'third', data: { featured: true, featuredOrder: 3 } }),
      entry({ id: 'first', data: { featured: true, featuredOrder: 1 } }),
      entry({ id: 'plain' }),
      entry({ id: 'unordered', data: { featured: true, date: new Date('2026-01-01') } }),
    ]);
    expect(featuredStories(stories).map((story) => story.slug)).toEqual(['first', 'third', 'unordered']);
  });
});
