import type { APIRoute } from 'astro';
import { absolute } from '../lib/site';

// Tells search engines what they may read. Before launch (ALLOW_INDEXING unset)
// it asks them to stay away. After launch it points them to the sitemap and
// keeps them out of the review copy, which also carries its own noindex tag.
export const GET: APIRoute = () => {
  const launched = process.env.ALLOW_INDEXING === '1';
  const lines = launched
    ? ['User-agent: *', 'Allow: /', 'Disallow: /review/', '', `Sitemap: ${absolute('/sitemap-index.xml')}`]
    : ['User-agent: *', 'Disallow: /'];
  return new Response(`${lines.join('\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
