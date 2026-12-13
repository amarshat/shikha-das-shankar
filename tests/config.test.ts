import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { GENRES, PRINT_LAYOUTS, TOPIC_SLUGS } from '../src/lib/taxonomy';

// The CMS form and the website must offer the same choices, or a piece saved
// in the CMS would fail the build.
const config = parse(readFileSync(new URL('../.pages.yml', import.meta.url), 'utf8'));
const values = (field: any): string[] => field.options.values.map((v: any) => (typeof v === 'string' ? v : v.value));
const entries: any[] = config.content.flatMap((item: any) => (item.type === 'group' ? item.items : [item]));
const byName = (name: string) => entries.find((item) => item.name === name);

describe('.pages.yml', () => {
  it('offers exactly the subjects the site knows', () => {
    expect(values(config.components.subjects).sort()).toEqual([...TOPIC_SLUGS].sort());
  });

  it('offers exactly the forms the site knows', () => {
    expect(values(config.components.form).sort()).toEqual([...GENRES].sort());
  });

  it('offers exactly the print layouts the site knows', () => {
    const layout = byName('archive').fields.find((field: any) => field.name === 'layout');
    expect(values(layout).sort()).toEqual([...PRINT_LAYOUTS].sort());
  });

  it('gives every collection and file a unique name', () => {
    const names = [...config.content.map((item: any) => item.name), ...entries.map((item) => item.name)].filter(
      (name, index, all) => all.indexOf(name) !== index,
    );
    expect(names).toEqual([]);
  });

  it('exposes only content and uploads, never code or workflows', () => {
    for (const item of entries) expect(item.path).toMatch(/^src\/content\//);
    for (const media of config.media) expect(media.input).toBe('public/uploads');
  });

  it('starts new journal pieces as drafts and never lets the CMS rename or delete writing', () => {
    expect(config.components.published.default).toBe(false);
    const journal = byName('journal');
    expect(journal.fields.find((field: any) => field.name === 'published').default).toBeUndefined();
    for (const name of ['journal', 'published', 'archive', 'podcasts']) {
      expect(byName(name).operations).toMatchObject({ rename: false, delete: false });
    }
  });

  it('resolves every component reference', () => {
    const check = (fields: any[]) => {
      for (const field of fields ?? []) {
        if (field.component) expect(Object.keys(config.components)).toContain(field.component);
        if (field.fields) check(field.fields);
      }
    };
    for (const item of entries) check(item.fields);
  });

  it('keeps uploads to ordinary photographs', () => {
    expect(config.media[0].extensions).toEqual(['jpg', 'jpeg', 'png', 'webp']);
  });
});
