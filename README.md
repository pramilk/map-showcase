# MapShowcase

Map tools, routing demos and open map data, built with MapLibre GL JS.

## Run it

Needs Node.js 22.23.4 or later.

```
npm install
npm run dev
```

## Check and deploy

```
npx playwright install chromium   # once
npm run check                     # types, lint, format, unit tests, build, browser tests
npm run deploy
```

`deploy` runs `check` first and publishes to Cloudflare. Sign in once with `npx wrangler login`.

The site address defaults to `https://map-showcase.pramilk.workers.dev` (see `astro.config.mjs`). Set the `SITE_URL`
environment variable to build for another address.
