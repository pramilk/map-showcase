import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// The public origin, used for canonical URLs and the sitemap. Set SITE_URL to override it, for example for a custom domain.
const site = process.env.SITE_URL || 'https://map-showcase.pramilk.workers.dev';

export default defineConfig({
  site,
  trailingSlash: 'always',
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
    worker: { format: 'es' },
  },
});
