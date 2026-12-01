# MapShowcase

Map tools, routing demos and open map data, built with MapLibre GL JS and open data. It is a fast, search friendly
static site with a few small interactive tools, a blog that explains how each one works, and a small Cloudflare Worker
behind it.

Live at https://map-showcase.pramilk.workers.dev

## What is in it

Every tool keeps its state in the page address after the `#`, so a link shares exactly what you see. Browsers do not
send that part to servers. Each tool page has a short "How to use it" guide with a picture, a "How it works" section,
an FAQ, and a blog article that explains it in depth.

### Routing

| Tool                         | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Delivery route optimizer** | Finds the best order for one driver to visit up to 50 stops, anywhere in the US within 150 km (straight line) of the start. Stops can be priorities, have time windows, be placed first, last or after another stop, and take a set time each. Times come from road speeds and typical delays at turns and signals, without live traffic. Add places by clicking the map, typing a street address (with suggestions) or pasting a list; drag a pin to move it and its address updates. Saved places are kept in the browser only. The run can be opened in Google Maps, shared as a link, or copied as a text list. |
| **Travel time areas**        | Shows how far you can get from a start in a given time, on foot, by bike or by car, drawn as an area on the map.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

### Tools

| Tool                                | What it does                                                                                                                                                                                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Distance and bearing calculator** | Measures between points along a straight (great circle) line, or by walking, cycling or driving routes, with the bearing of each leg. It can also find where a given distance on a bearing leads. Points show their street address.                |
| **Elevation profile**               | Draws the height of a path from terrain data, with the total climb and descent, and the height of a single place.                                                                                                                                  |
| **Map file viewer**                 | Opens GeoJSON, KML, GPX, WKT, CSV with coordinates and encoded polylines. It lists the features, hovering one highlights it on the map, checks and fixes problems in the data, and converts between the formats. Files are read on your device.    |
| **Choropleth map maker**            | Colours a world map from your own numbers (a CSV of countries and values), with choices of classes and colour ramps. Saves the result as SVG or PNG.                                                                                               |
| **Photo location map**              | Reads the GPS position and time from the photos you choose, entirely on your device, and shows where and when they were taken. Saves the places as GeoJSON, KML, GPX or CSV. Nothing is uploaded and nothing about the photos goes in the address. |

### World

| Tool                        | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Map projection explorer** | Shows the world in 18 projections, with equal circles that reveal each one's distortion, and compares two side by side. Each has notes on what it keeps, what it is good for and its PROJ definition.                                                                                                                                                                                                                                              |
| **Country size comparison** | Drag countries over each other on the map to see how big they really are; the map's own projection makes high latitudes look larger.                                                                                                                                                                                                                                                                                                               |
| **Disputed borders map**    | Shows how different countries draw contested borders, so you can see the same area as each of them does.                                                                                                                                                                                                                                                                                                                                           |
| **Antipode map**            | Finds the point on the opposite side of the Earth: two turnable globes and a flat map of every land mass with its antipode. Saves as SVG or PNG.                                                                                                                                                                                                                                                                                                   |
| **Day and night map**       | Shows which parts of the world are in daylight at a chosen moment, with sunrise and sunset times for a place.                                                                                                                                                                                                                                                                                                                                      |
| **Eclipse map**             | Shows where solar and lunar eclipses can be seen, with darker shading where more of the sun is covered and a band where it is total or annular. Click the map or type a city for the times there and a picture of the sun at its most covered. A player at the bottom of the map plays the eclipse, moving the shadow and the sun and moon across the Earth, and a card beside the map lists the eclipses that place saw lately and will see next. |

Planned: a places explorer (US places by category) and an earthquake map (recent quakes from USGS).

### Blog

More than twenty articles explain how the tools work: the delivery optimizer, how routing data is stored and searched
(A* and Dijkstra, with animations), great-circle distance, the elevation data, map projections, eclipses, and one
article per file format (GeoJSON, KML, GPX, WKT, CSV with coordinates, encoded polylines). They have diagrams, and a
"The code" section that links to the source on GitHub.

## How it is built

- **Astro 7** builds static pages; **React 19** islands (`client:idle`) hold the interactive parts. TypeScript in
  strict mode, **Tailwind 4**, **Biome** for lint and format.
- **MapLibre GL** draws the street maps, with **OpenFreeMap** tiles. Where a whole-world or projection picture is
  clearer (globes, projections, choropleths, disputed borders), it is drawn as SVG with **d3-geo** instead. The rule:
  MapLibre where a real map you can zoom into helps, drawn maps otherwise.
- **Road routing runs in the browser.** The road network is a PMTiles archive in Cloudflare R2, read in pieces with
  range requests. Searches (A*, one-to-many Dijkstra) and the stop ordering run in Web Workers, so the page never
  freezes. Elevation uses terrain tiles from AWS Open Data. Sun and moon positions use **astronomy-engine**.
- **A Cloudflare Worker** (`src/worker`) serves the static files, writes the visitor's approximate position into map
  pages so a map opens near them (nothing stored), serves the routing archive, and provides the address routes below.
- **Cloudflare R2** holds the road data archive; **Vitest** and **Playwright** test it.

### Address lookups

Typing an address in the delivery optimizer suggests matches, and placing or moving a point names its address. These go
through the Worker, which asks Bing Maps and returns only what the page needs:

| Route               | Does                                                                         |
| ------------------- | ---------------------------------------------------------------------------- |
| `POST /api/suggest` | Address and place suggestions as you type, ranked near the map being viewed. |
| `POST /api/geocode` | The position of a chosen address.                                            |
| `POST /api/reverse` | The street address at a position.                                            |

The routes answer only requests from this site's own pages and are rate limited per visitor. The Bing key is a Worker
secret and never reaches the browser:

```
npx wrangler secret put BING_MAPS_KEY
```

Without the key, suggestions and addresses for points are off, and typed addresses are looked up with the US Census
geocoder instead. Nothing typed or placed is stored or logged. Check Bing Maps' terms of use for your own use of it.

## Privacy

Tools calculate in the browser. Points and settings live in the page address after the `#`. Saved places are kept in
the browser only, never in the address or in logs. The only things sent out are described on the site's Privacy page:
map tiles, terrain tiles, road data pieces, and the address text and positions above.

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

## Where things are

| Path                   | What is there                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `src/features/<tool>/` | One folder per tool: `domain` (plain logic), `components`, `services`, `workers`, with tests beside the code.         |
| `src/shared/`          | What tools share: the map layer, routing search, geodata readers and writers, projections, address lookups, settings. |
| `src/content/`         | The text of each tool page, and the blog articles (`src/content/blog`).                                               |
| `src/pages/`           | One page per tool, the blog, About and Privacy.                                                                       |
| `src/worker/`          | The Cloudflare Worker.                                                                                                |
| `e2e/`                 | Browser tests, one spec per tool.                                                                                     |
| `bench/`               | Benchmarks for the routing search and the stop ordering (`npm run bench:matrix`, `bench:astar`, `bench:optimize`).    |
| `scripts/`             | Builds the pictures and data: see below.                                                                              |
| `public/`              | Static files, including the pictures the scripts make.                                                                |

## Making the pictures

The pictures are made by scripts, so they can be retaken when a tool changes. The screenshot scripts use the live site
and public landmarks only.

| Command                                                              | Makes                                                                                           |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `node scripts/generate-howto-screenshots.mjs [site] [name]`          | The "How to use it" pictures on each tool page (`public/howto`).                                |
| `node scripts/generate-home-images.mjs [site]`                       | The home page cards and top picture, cut from real screenshots (`public/cards`, `public/home`). |
| `node scripts/generate-blog-diagrams.mjs`                            | The diagrams in the blog articles (`public/blog-media`).                                        |
| `node scripts/generate-social-images.mjs`                            | The pictures shown when a page is shared.                                                       |
| `node scripts/generate-coastline.mjs`, `generate-terrain-sample.mjs` | Small data files served by the site.                                                            |
| `node scripts/optimize-blog-media.mjs`                               | Shrinks blog pictures.                                                                          |

## Credits

Map data © OpenStreetMap contributors, basemap by OpenFreeMap, coastlines from Natural Earth, terrain from AWS Open
Data, colour schemes from ColorBrewer. The full list of what the site builds on is on its About page.
