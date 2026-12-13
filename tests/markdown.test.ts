import { describe, expect, it } from 'vitest';
import rehypeEditorial, { withBase } from '../src/lib/rehype-editorial.mjs';

const el = (tagName: string, properties: Record<string, any> = {}, children: any[] = []) => ({ type: 'element', tagName, properties, children });
const text = (value: string) => ({ type: 'text', value });
const run = (children: any[], base = '/site', path?: string) => {
  const tree = { type: 'root', children };
  rehypeEditorial({ base })(tree, path ? { path } : undefined);
  return tree.children;
};

describe('withBase', () => {
  it('prefixes site-relative paths', () => {
    expect(withBase('/site/', '/uploads/a.jpg')).toBe('/site/uploads/a.jpg');
    expect(withBase('/site', '/writing/')).toBe('/site/writing/');
  });

  it('does not prefix twice', () => {
    expect(withBase('/site/', '/site/uploads/a.jpg')).toBe('/site/uploads/a.jpg');
  });

  it('leaves everything alone at the root of a domain', () => {
    expect(withBase('/', '/uploads/a.jpg')).toBe('/uploads/a.jpg');
  });

  it('leaves external and protocol-relative addresses alone', () => {
    expect(withBase('/site', 'https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
    expect(withBase('/site', '//example.com/a.jpg')).toBe('//example.com/a.jpg');
  });
});

describe('article text', () => {
  it('removes scripts, frames and inline event handlers', () => {
    const out = run([
      { type: 'raw', value: '<script>alert(1)</script>' },
      { type: 'raw', value: '<iframe src="https://example.com"></iframe>' },
      { type: 'raw', value: '<img src="x" onerror="alert(1)">' },
      { type: 'raw', value: '<a href="javascript:alert(1)">x</a>' },
      { type: 'raw', value: '<br>' },
    ]);
    expect(out).toEqual([{ type: 'raw', value: '<br>' }]);
  });

  it('removes links with unsafe schemes but keeps the words', () => {
    const [p] = run([el('p', {}, [el('a', { href: 'javascript:alert(1)' }, [text('click')])])]);
    expect(p.children[0].properties.href).toBeUndefined();
    expect(p.children[0].children[0].value).toBe('click');
  });

  it('marks links that leave the site and fixes links within it', () => {
    const [p] = run([
      el('p', {}, [el('a', { href: 'https://nripulse.com/x' }, [text('out')]), text(' and '), el('a', { href: '/about/' }, [text('in')])]),
    ]);
    expect(p.children[0].properties.rel).toEqual(['noopener', 'noreferrer']);
    expect(p.children[2].properties.href).toBe('/site/about/');
  });

  it('turns a photograph on its own into a figure with its caption', () => {
    const [figure] = run([el('p', {}, [el('img', { src: '/uploads/a.jpg', alt: 'A street', title: 'Lodhi Colony' })])]);
    expect(figure.tagName).toBe('figure');
    expect(figure.children[0].properties).toMatchObject({ src: '/site/uploads/a.jpg', alt: 'A street', loading: 'lazy' });
    expect(figure.children[0].properties.title).toBeUndefined();
    expect(figure.children[1].tagName).toBe('figcaption');
    expect(figure.children[1].children[0].value).toBe('Lodhi Colony');
  });

  it('leaves a photograph inside a sentence where it is', () => {
    const [p] = run([el('p', {}, [text('See '), el('img', { src: '/uploads/a.jpg', alt: '' })])]);
    expect(p.tagName).toBe('p');
    expect(p.children[1].properties.src).toBe('/site/uploads/a.jpg');
  });

  it('leaves web addresses printed in an old article as plain words', () => {
    const link = () => el('a', { href: 'http://www.example.gov.in/' }, [text('http://www.example.gov.in/')]);
    const [printed] = run([link()], '/site', '/repo/src/content/archive/a-story.md');
    expect(printed.properties.href).toBeUndefined();
    expect(printed.children[0].value).toBe('http://www.example.gov.in/');
    const [essay] = run([link()], '/site', '/repo/src/content/journal/an-essay.md');
    expect(essay.properties.href).toBe('http://www.example.gov.in/');
  });
});
