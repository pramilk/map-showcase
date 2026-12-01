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
SITE_URL=https://your.domain npm run deploy
```

`deploy` runs `check` first and publishes to Cloudflare. Sign in once with `npx wrangler login`.

On PowerShell: `$env:SITE_URL = 'https://your.domain'; npm run deploy`.
