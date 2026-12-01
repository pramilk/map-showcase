import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// Canonical URLs and the sitemap need the public origin. `npm run deploy` refuses to run without SITE_URL.
const site = process.env.SITE_URL ?? 'https://mapshowcase.example';

export default defineConfig({
  site,
  trailingSlash: 'always',
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
    worker: { format: 'es' },
  },
});
