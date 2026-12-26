// @ts-check
import { rename, rmdir, rm } from 'node:fs/promises';
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// Static output (default) — deploys directly to Cloudflare Pages.
// Tailwind v4 uses the official Vite plugin.

/**
 * Draft pages live in src/pages/drafts/. They render normally in `astro dev`
 * for local preview, but this integration removes them from the build output —
 * so they can never be published by any deploy path: Cloudflare's Git build or
 * a manual `wrangler pages deploy dist`.
 * @returns {import('astro').AstroIntegration}
 */
function excludeDraftsFromBuild() {
  return {
    name: 'exclude-drafts-from-build',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        await rm(new URL('./drafts/', dir), { recursive: true, force: true });
        logger.info('Removed draft pages (src/pages/drafts/) from build output');
      },
    },
  };
}

// Pages looks for the closest 404.html. Keep this fallback inside /docs/
// so removed wiki pages cannot resolve to the marketing home page.
/** @returns {import('astro').AstroIntegration} */
function docsNotFound() {
  return {
    name: 'docs-not-found',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        await rename(new URL('./docs/missing/index.html', dir), new URL('./docs/404.html', dir));
        await rmdir(new URL('./docs/missing/', dir));
      },
    },
  };
}

export default defineConfig({
  site: 'https://concordvoice.com',
  integrations: [excludeDraftsFromBuild(), docsNotFound()],

  vite: {
    plugins: [tailwindcss()]
  }
});