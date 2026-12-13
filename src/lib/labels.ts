import type { Story } from './policy';
import { GENRE_LABELS, MEDIUM_LABELS } from './taxonomy';
import { publishedLabel } from './site';

export const storyPath = (story: Story) => `/writing/${story.slug}/`;

export const genreLabel = (story: Story) => GENRE_LABELS[story.genre];
export const mediumLabel = (story: Story) => MEDIUM_LABELS[story.medium];

/** "NRI Pulse · October 30, 2026", to whatever precision is known. */
export function sourceLine(story: Story): string {
  const when = publishedLabel(story);
  const where = story.medium === 'journal' && !story.url ? undefined : story.publication;
  return [where, when].filter(Boolean).join(' · ');
}

/** What the reader can do with this piece, in words. */
export function actionLabel(story: Story): string {
  if (story.canRead) return 'Read the story';
  if (story.url) return `Read at ${story.publication}`;
  return 'About this piece';
}
