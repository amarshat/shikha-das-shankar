import type { APIRoute } from 'astro';
import { getPage, getStories } from '../lib/catalogue';
import { absolute, escapeHtml } from '../lib/site';

// A plain RSS feed of everything that can be read on this site.
export const GET: APIRoute = async () => {
  const site = (await getPage('site')).data;
  const stories = (await getStories()).filter((story) => story.canRead && story.date && !story.isDraft && !story.isPrivate);

  const items = stories
    .map(
      (story) => `    <item>
      <title>${escapeHtml(story.title)}</title>
      <link>${absolute(`/writing/${story.slug}/`)}</link>
      <guid isPermaLink="true">${absolute(`/writing/${story.slug}/`)}</guid>
      <pubDate>${story.date!.toUTCString()}</pubDate>
      <description>${escapeHtml(story.description)}</description>
    </item>`,
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeHtml(site.name)}</title>
    <link>${absolute('/')}</link>
    <description>${escapeHtml(site.description)}</description>
    <language>en</language>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
