// The three independent ways a piece of writing is described.
// Medium: where it appeared. Genre: what kind of writing it is. Topic: what it is about.
// Topic titles and descriptions are Shikha's own and live in src/content/pages/site.md.
// The lists here must match the choices offered in .pages.yml.

export const TOPIC_SLUGS = [
  'people-and-society',
  'food-and-culture',
  'technology-and-society',
  'family-and-sustainable-living',
] as const;
export type TopicSlug = (typeof TOPIC_SLUGS)[number];

export const GENRES = [
  'feature',
  'profile',
  'essay',
  'review',
  'interview',
  'cover-story',
  'city-report',
  'event',
  'news',
  'case-study',
  'column',
] as const;
export type Genre = (typeof GENRES)[number];

export const GENRE_LABELS: Record<Genre, string> = {
  feature: 'Feature',
  profile: 'Profile',
  essay: 'Personal essay',
  review: 'Review',
  interview: 'Interview',
  'cover-story': 'Cover story',
  'city-report': 'City report',
  event: 'Event coverage',
  news: 'News',
  'case-study': 'Case study',
  column: 'Column',
};

export const MEDIUMS = ['journal', 'digital', 'newspaper', 'magazine'] as const;
export type Medium = (typeof MEDIUMS)[number];

export const MEDIUM_LABELS: Record<Medium, string> = {
  journal: 'Journal',
  digital: 'Online',
  newspaper: 'Newspaper',
  magazine: 'Magazine',
};

export const PRINT_LAYOUTS = ['profile-photo-led', 'civic-report', 'standard-print', 'interview', 'magazine-feature'] as const;
export type PrintLayout = (typeof PRINT_LAYOUTS)[number];
