import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// The public origin, used for canonical URLs and the sitemap. Set SITE_URL to override it, for example for a custom domain.
const site = process.env.SITE_URL || 'https://map-showcase.pramilk.workers.dev';

// In development and preview there is no Worker, so data requests go to the bucket's public address.
const dataProxy = {
  '/data': {
    target: 'https://pub-48c3ab83bf4e45b8862678bbac92408e.r2.dev',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/data/, ''),
  },
};

export default defineConfig({
  site,
  trailingSlash: 'always',
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
    worker: { format: 'es' },
    server: { proxy: dataProxy },
    preview: { proxy: dataProxy },
  },
});
