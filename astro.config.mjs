import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import rehypeEditorial from './src/lib/rehype-editorial.mjs';
import shrinkUploads from './src/lib/shrink-uploads.mjs';
import pruneUploads from './src/lib/prune-uploads.mjs';
import makeThumbs from './src/lib/make-thumbs.mjs';

// Where the site lives. Defaults suit GitHub Pages project hosting.
// For a custom domain set SITE_URL=https://example.com and BASE_PATH=/
const site = process.env.SITE_URL || 'https://amarshat.github.io';
const base = process.env.BASE_PATH || '/shikha-das-shankar';

const showsDrafts = ['REVIEW_BUILD', 'SHOW_DRAFTS', 'PRIVATE_PREVIEW'].some((name) => process.env[name] === '1');

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // Keep ordinary whitespace handling so prose in templates is never run together.
  compressHTML: true,
  integrations: [
    sitemap({ filter: (page) => !page.includes('/404') }),
    // Order matters: make small copies, drop what no page uses, then compress what is left.
    makeThumbs(),
    // Builds that show drafts keep every upload. The public build keeps only what it uses.
    pruneUploads({ enabled: !showsDrafts }),
    shrinkUploads(),
  ],
  markdown: {
    processor: unified({
      rehypePlugins: [[rehypeEditorial, { base }]],
    }),
  },
  fonts: [
    {
      name: 'Cormorant Garamond',
      cssVariable: '--font-display',
      provider: fontProviders.fontsource(),
      weights: [400, 500, 600],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['Iowan Old Style', 'Palatino Linotype', 'Georgia', 'serif'],
    },
    {
      name: 'Source Serif 4',
      cssVariable: '--font-serif',
      provider: fontProviders.fontsource(),
      weights: [400, 600, 700],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['Georgia', 'Times New Roman', 'serif'],
    },
    {
      name: 'DM Sans',
      cssVariable: '--font-sans',
      provider: fontProviders.fontsource(),
      weights: [400, 500, 600],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Helvetica Neue', 'Arial', 'sans-serif'],
    },
  ],
});
