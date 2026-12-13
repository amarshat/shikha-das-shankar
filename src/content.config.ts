import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { GENRES, PRINT_LAYOUTS, TOPIC_SLUGS } from './lib/taxonomy';

// The CMS writes an empty string or null when a field is left blank.
const blank = (value: unknown) => (value === '' || value === null ? undefined : value);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blank, schema.optional());

const text = z.string().trim();
const topics = z.preprocess((v) => (v == null || v === '' ? [] : v), z.array(z.enum(TOPIC_SLUGS)).default([]));
const genre = z.enum(GENRES);
const flag = z.preprocess((v) => (v == null || v === '' ? false : v), z.boolean().default(false));
const link = z.url({ protocol: /^https?$/ });

const cover = {
  cover: optional(text),
  coverAlt: optional(text),
  coverCredit: optional(text),
};

/** Essays and posts written for this site. Shikha's own work, hosted here. */
const journal = defineCollection({
  loader: glob({ base: './src/content/journal', pattern: '*.md' }),
  schema: z.object({
    title: text.min(1),
    description: text.min(1),
    date: z.coerce.date(),
    genre: genre.default('essay'),
    topics,
    ...cover,
    firstPublishedIn: optional(text),
    firstPublishedUrl: optional(link),
    featured: flag,
    published: flag,
  }),
});

/** Work published by someone else and linked from here. */
const published = defineCollection({
  loader: glob({ base: './src/content/published', pattern: '*.md' }),
  schema: z.object({
    title: text.min(1),
    publication: text.min(1),
    url: link,
    date: optional(z.coerce.date()),
    genre,
    topics,
    description: text.min(1),
    firstLine: optional(text),
    series: optional(text),
    ...cover,
    fullTextCleared: flag,
    featured: flag,
    featuredOrder: optional(z.number()),
    published: flag,
  }),
});

/** Newspaper and magazine work from the print years. */
const archiveSchema = z.object({
  title: text.min(1),
  deck: optional(text),
  kicker: optional(text),
  subject: optional(text),
  publication: text.min(1),
  medium: z.enum(['newspaper', 'magazine']),
  originalByline: optional(text),
  date: optional(z.coerce.date()),
  year: optional(z.coerce.string()),
  genre,
  topics,
  description: text.min(1),
  pullQuote: optional(text),
  layout: z.preprocess(blank, z.enum(PRINT_LAYOUTS).default('standard-print')),
  url: optional(link),
  ...cover,
  scan: optional(text),
  scanAlt: optional(text),
  scanCredit: optional(text),
  sidebarTitle: optional(text),
  sidebarPoints: z.preprocess((value) => (Array.isArray(value) ? value.filter(Boolean) : []), z.array(text)),
  fullTextCleared: flag,
  scanCleared: flag,
  photosCleared: flag,
  featured: flag,
  featuredOrder: optional(z.number()),
  published: flag,
});

const archive = defineCollection({
  loader: glob({ base: './src/content/archive', pattern: '*.md' }),
  schema: archiveSchema,
});

/** Local-only reconstructions awaiting rights confirmation. See private/README.md */
const archivePrivate = defineCollection({
  loader: glob({ base: './private/archive', pattern: '*.md' }),
  schema: archiveSchema,
});

const podcasts = defineCollection({
  loader: glob({ base: './src/content/podcasts', pattern: '*.md' }),
  schema: z.object({
    title: text.min(1),
    series: text.min(1),
    seriesTagline: optional(text),
    role: optional(text),
    url: link,
    date: optional(z.coerce.date()),
    description: text.min(1),
    featured: flag,
    published: flag,
  }),
});

const page = (name: string, schema: z.ZodType) =>
  defineCollection({ loader: glob({ base: './src/content/pages', pattern: `${name}.md` }), schema });

const site = page(
  'site',
  z.object({
    name: text,
    designation: text,
    description: text,
    location: text,
    email: z.email(),
    social: z.array(z.object({ label: text, url: link })).default([]),
    footerLine: optional(text),
    rightsNote: optional(text),
    shareImage: optional(text),
    topics: z.array(z.object({ slug: z.enum(TOPIC_SLUGS), title: text, description: text })),
  }),
);

const home = page(
  'home',
  z.object({
    headline: text,
    intro: text,
    primaryCta: text,
    secondaryCta: text,
    portrait: optional(text),
    portraitAlt: optional(text),
    portraitCaption: optional(text),
    storiesLabel: text,
    storiesHeading: text,
    storiesIntro: text,
    topicsLabel: text,
    topicsHeading: text,
    archiveLabel: text,
    archiveHeading: text,
    archiveIntro: text,
    aboutLabel: text,
    aboutQuote: text,
    aboutText: text,
    aboutPortrait: optional(text),
    aboutPortraitAlt: optional(text),
    lifeLabel: text,
    lifeHeading: text,
    lifeText: text,
    lifeCta: text,
    podcastLabel: text,
    podcastHeading: text,
    closingHeading: text,
    closingText: text,
    closingCta: text,
    closingNote: optional(text),
  }),
);

const about = page(
  'about',
  z.object({
    label: text,
    heading: text,
    pullQuote: optional(text),
    portrait: optional(text),
    portraitAlt: optional(text),
    secondPortrait: optional(text),
    secondPortraitAlt: optional(text),
    details: z.array(z.object({ label: text, text: text })).default([]),
    closingHeading: optional(text),
    closingCta: optional(text),
  }),
);

const lifeStories = page(
  'life-stories',
  z.object({
    label: text,
    heading: text,
    intro: text,
    portrait: optional(text),
    portraitAlt: optional(text),
    whyHeading: text,
    whyText: z.array(text),
    quote: optional(text),
    offeringsHeading: text,
    offerings: z.array(z.object({ title: text, text: text })),
    processLabel: text,
    processHeading: text,
    processIntro: optional(text),
    steps: z.array(z.object({ title: text, text: text })),
    promiseHeading: text,
    promises: z.array(z.object({ title: text, text: text })),
    exampleHeading: optional(text),
    exampleText: optional(text),
    closingHeading: text,
    closingText: optional(text),
    closingCta: text,
  }),
);

const contact = page(
  'contact',
  z.object({
    label: text,
    heading: text,
    intro: text,
    portrait: optional(text),
    portraitAlt: optional(text),
    formHeading: text,
    formNote: text,
    projectTypes: z.array(text),
    privacyNote: text,
    // The address a Formspree form posts to. While it is empty the contact
    // form opens the visitor's own email app instead of sending anything.
    formEndpoint: optional(z.string().regex(/^https:\/\/formspree\.io\/f\/[A-Za-z0-9]+$/)),
    formNoteSend: optional(text),
  }),
);

const writing = page(
  'writing',
  z.object({
    label: text,
    heading: text,
    intro: text,
    archiveName: z.preprocess(blank, text.default('The Print Years')),
    archiveStrap: optional(text),
    podcastsLabel: text,
    podcastsHeading: text,
    podcastsIntro: text,
  }),
);

export const collections = {
  journal,
  published,
  archive,
  ...(process.env.PRIVATE_PREVIEW === '1' ? { archivePrivate } : {}),
  podcasts,
  site,
  home,
  about,
  lifeStories,
  contact,
  writing,
};
