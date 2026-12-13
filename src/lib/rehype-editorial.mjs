// A small rehype plugin applied to every Markdown body (journal essays,
// print transcriptions, the About page).
//
// 1. Drops raw HTML that could run code. Authors write in a rich text editor,
//    so scripts, iframes and inline event handlers have no business here.
// 2. Makes site-relative URLs work under a base path (GitHub Pages project
//    sites live at /repository-name/). The CMS saves images as /uploads/x.jpg.
// 3. Turns a photograph standing alone in a paragraph into a <figure>, with
//    its Markdown title as the caption, and lazy-loads it.
// 4. Marks links that leave the site.
// 5. In a print transcription, leaves printed web addresses as plain words.
//    An address printed years ago may belong to anyone today.

const UNSAFE_RAW = /<\s*(script|iframe|object|embed|style|link|meta|form|base)\b|\son\w+\s*=|javascript:/i;
const SAFE_SCHEME = /^(https?:|mailto:|tel:|#|\/|\.{1,2}\/)/i;

function withBase(base, url) {
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) return url;
  const root = base.replace(/\/+$/, '');
  if (!root || url === root || url.startsWith(root + '/')) return url;
  return root + url;
}

/** True for the files of the print archive. */
const isPrintArchive = (path) => /[\\/]content[\\/]archive[\\/]/.test(String(path ?? ''));

export default function rehypeEditorial({ base = '/' } = {}) {
  let plainAddresses = false;

  function walk(node) {
    if (!node.children) return;
    node.children = node.children.filter((child) => !(child.type === 'raw' && UNSAFE_RAW.test(child.value)));

    node.children = node.children.map((child) => {
      if (child.type !== 'element') return child;

      if (child.tagName === 'img') {
        child.properties.src = withBase(base, child.properties.src);
        child.properties.loading = 'lazy';
        child.properties.decoding = 'async';
      }

      if (child.tagName === 'a' && typeof child.properties.href === 'string') {
        const href = child.properties.href.trim();
        if (!SAFE_SCHEME.test(href)) {
          delete child.properties.href;
        } else if (/^https?:/i.test(href)) {
          if (plainAddresses) delete child.properties.href;
          else child.properties.rel = ['noopener', 'noreferrer'];
        } else {
          child.properties.href = withBase(base, href);
        }
      }

      // <p><img></p> becomes <figure><img><figcaption>title</figcaption></figure>
      if (child.tagName === 'p') {
        const meaningful = child.children.filter((c) => !(c.type === 'text' && !c.value.trim()));
        if (meaningful.length === 1 && meaningful[0].type === 'element' && meaningful[0].tagName === 'img') {
          const img = meaningful[0];
          img.properties.src = withBase(base, img.properties.src);
          img.properties.loading = 'lazy';
          img.properties.decoding = 'async';
          const caption = img.properties.title;
          delete img.properties.title;
          const figure = { type: 'element', tagName: 'figure', properties: {}, children: [img] };
          if (caption) {
            figure.children.push({
              type: 'element',
              tagName: 'figcaption',
              properties: {},
              children: [{ type: 'text', value: String(caption) }],
            });
          }
          return figure;
        }
      }

      walk(child);
      return child;
    });
  }

  return (tree, file) => {
    plainAddresses = isPrintArchive(file?.path);
    walk(tree);
  };
}

export { withBase, isPrintArchive };
