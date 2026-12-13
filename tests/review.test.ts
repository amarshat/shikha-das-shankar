import { describe, expect, it } from 'vitest';
import { isValidKey, reviewPath } from '../scripts/build-review.mjs';
import { referencedUploads } from '../src/lib/prune-uploads.mjs';
import { thumbPath } from '../src/lib/make-thumbs.mjs';

describe('the review address', () => {
  it('accepts a long URL-safe key', () => {
    expect(isValidKey('k7Qw2xN9bTz4LmP8sVd3HfYc6RgJ1aEu')).toBe(true);
  });

  it('refuses a short or guessable key', () => {
    expect(isValidKey('preview')).toBe(false);
    expect(isValidKey('')).toBe(false);
    expect(isValidKey(undefined)).toBe(false);
  });

  it('refuses a key that could change the path', () => {
    expect(isValidKey('../../aaaaaaaaaaaaaaaaaaaaaaaaaaaa')).toBe(false);
    expect(isValidKey('aaaaaaaaaaaaaaaaaaaaaaaa/index')).toBe(false);
    expect(isValidKey('aaaaaaaaaaaaaaaaaaaaaaaa bbbb')).toBe(false);
  });

  it('sits below the site, whatever the base path looks like', () => {
    expect(reviewPath('/shikha-das-shankar', 'KEY')).toBe('/shikha-das-shankar/review/KEY');
    expect(reviewPath('/shikha-das-shankar/', 'KEY')).toBe('/shikha-das-shankar/review/KEY');
    expect(reviewPath('/', 'KEY')).toBe('/review/KEY');
    expect(reviewPath('', 'KEY')).toBe('/review/KEY');
  });
});

describe('uploads kept in the public site', () => {
  it('keeps what a page uses, in any kind of attribute or stylesheet', () => {
    const used = referencedUploads([
      '<img src="/site/uploads/portraits/a.webp" alt="">',
      '<meta property="og:image" content="https://example.com/site/uploads/share-card.jpg">',
      '.hero{background:url(/site/uploads/b.png)}',
    ]);
    expect([...used].sort()).toEqual(['b.png', 'portraits/a.webp', 'share-card.jpg']);
  });

  it('does not keep a file nothing mentions', () => {
    expect(referencedUploads(['<p>No photographs here</p>']).has('draft-photo.jpg')).toBe(false);
  });

  it('matches an escaped address to the file on disk', () => {
    expect(referencedUploads(['<img src="/uploads/my%20photo.jpg">']).has('my photo.jpg')).toBe(true);
  });
});

describe('small copies of uploads', () => {
  it('lives beside the uploads, always as a JPEG', () => {
    expect(thumbPath('/uploads/clippings/a-story.jpg')).toBe('/uploads/_thumbs/clippings/a-story.jpg');
    expect(thumbPath('/uploads/photo.PNG')).toBe('/uploads/_thumbs/photo.jpg');
  });

  it('leaves anything that is not an uploaded picture alone', () => {
    expect(thumbPath('https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
    expect(thumbPath('/uploads/notes.pdf')).toBe('/uploads/notes.pdf');
  });
});
