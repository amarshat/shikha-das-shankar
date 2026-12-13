import { withBase } from './rehype-editorial.mjs';
import { thumbPath } from './make-thumbs.mjs';

const BASE = import.meta.env.BASE_URL;

/** A site-relative path that works under the configured base path. */
export function href(path = '/'): string {
  if (/^(https?:|mailto:|tel:|#)/i.test(path)) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  return withBase(BASE, clean);
}

/**
 * The small copy of an uploaded picture, for cards and lists. Small copies are
 * made when the site is built, so the dev server falls back to the original.
 */
export function thumb(upload: string): string {
  return href(import.meta.env.DEV ? upload : thumbPath(upload));
}

/** Absolute URL for canonical links, social previews and structured data. */
export function absolute(path = '/'): string {
  if (/^https?:/i.test(path)) return path;
  return new URL(href(path), import.meta.env.SITE).toString();
}

const longDate = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const monthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const formatDate = (date: Date) => longDate.format(date);
export const formatMonth = (date: Date) => monthYear.format(date);
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** When was this published, to the precision we actually know. Never invented. */
export function publishedLabel(story: { date?: Date; year?: string }): string | undefined {
  if (story.date) return formatDate(story.date);
  if (story.year) return story.year;
  return undefined;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Headings may mark a phrase for italics with *asterisks*. Everything else is escaped. */
export function emphasis(value: string): string {
  return escapeHtml(value).replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

export const plain = (value: string) => value.replace(/\*([^*]+)\*/g, '$1');

export function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
