// Takes the pictures on the home page from a running copy of the site: one cut from the map of each tool, and a
// larger one of a planned delivery run for the top of the page. They are real screenshots, so they match the tools.
//   node scripts/generate-home-images.mjs [site address] [--crop-only]
// The places are public landmarks. The map in each picture carries its own attribution.
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { SHOTS } from './toolShots.mjs';

const args = process.argv.slice(2);
const cropOnly = args.includes('--crop-only');
const site = args.find((arg) => !arg.startsWith('--')) ?? 'https://map-showcase.pramilk.workers.dev';
const RAW = 'node_modules/.cache/home-raw';
const VIEWPORT = { width: 1280, height: 800 };
/** Taken at twice the size, so that a tight crop is still sharp. */
const SCALE = 2;
/** A card picture: 16 by 10, twice as sharp as it is shown. */
const CARD = { width: 640, height: 400 };

/** Which tool page each card shows, and the part of the 1280 x 800 screenshot (in CSS pixels) that is cut from it. */
const CARDS = {
  'delivery-route-optimizer': { shot: 'delivery-plan', crop: { left: 368, top: 78, width: 896, height: 560 } },
  'travel-time-areas': { shot: 'travel-time' },
  // The panel beside the map: the hexagons of how far transit gets you in an hour from Pike Place Market.
  'transit-reach-map': { shot: 'transit', crop: { left: 8, top: 62, width: 1008, height: 630 } },
  // The panel beside the map: the total and the time, with the route they are for.
  'distance-bearing-calculator': { shot: 'distance', crop: { left: 8, top: 62, width: 1008, height: 630 } },
  // The panel beside the terrain map: the climb and the height along the path, with the path over the hills.
  'elevation-profile': { shot: 'elevation', crop: { left: 8, top: 62, width: 1008, height: 630 } },
  // Wide enough for the whole line and the whole area.
  'geojson-viewer': {
    shot: 'geojson',
    // The tool fits the data hard against its edges, so the map is zoomed out once for room around it.
    after: async (page) => {
      await page.getByRole('button', { name: 'Zoom out' }).click();
      await page.waitForTimeout(1500);
    },
    crop: { left: 400, top: 150, width: 800, height: 500 },
  },
  'choropleth-map-maker': { shot: 'choropleth', crop: { left: 560, top: 135, width: 640, height: 400 } },
  'photo-location-map': { shot: 'photos', crop: { left: 440, top: 215, width: 830, height: 519 } },
  'map-projection-explorer': { shot: 'projections', crop: { left: 520, top: 105, width: 640, height: 400 } },
  'country-size-comparison': { shot: 'country-size', crop: { left: 700, top: 440, width: 480, height: 300 } },
  // The same place as two countries draw it: that is what the tool is about.
  'disputed-borders-map': {
    shot: 'disputed',
    pair: 'disputed-ua',
    labels: ["Russia's view", "Ukraine's view"],
    crop: { left: 634, top: 125, width: 384, height: 480 },
  },
  'antipode-map': { shot: 'antipode', crop: { left: 430, top: 72, width: 460, height: 288 } },
  // The panel beside the map: the time, the day's light and the shading over the world.
  'day-night-map': { shot: 'day-night-card', crop: { left: 8, top: 62, width: 1008, height: 630 } },
  // The question card: the outline and the names to choose from.
  'guess-the-outline': { shot: 'outline', crop: { left: 400, top: 56, width: 860, height: 538 } },
  // The table, part way through.
  'map-jigsaw': { shot: 'jigsaw', crop: { left: 392, top: 66, width: 872, height: 545 } },
  // The restyled map.
  'map-style-designer': { shot: 'style-designer', crop: { left: 400, top: 70, width: 860, height: 538 } },
  'eclipse-map': { shot: 'eclipse-card', crop: { left: 380, top: 60, width: 840, height: 525 } },
};
const DEFAULT_CROP = { left: 400, top: 70, width: 800, height: 500 };

mkdirSync(RAW, { recursive: true });
mkdirSync('public/cards', { recursive: true });
mkdirSync('public/home', { recursive: true });

if (!cropOnly) {
  const browser = await chromium.launch();
  const wanted = new Set(Object.values(CARDS).flatMap(({ shot, pair }) => (pair ? [shot, pair] : [shot])));
  /** What a card does after its tool page is ready, so that the picture is framed with room to spare. */
  const extra = Object.fromEntries(Object.values(CARDS).flatMap(({ shot, after }) => (after ? [[shot, after]] : [])));
  for (const { name, path, act } of SHOTS.filter((shot) => wanted.has(shot.name))) {
    const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: SCALE, colorScheme: 'light' });
    await page.goto(`${site}${path}`, { waitUntil: 'networkidle' });
    await act?.(page);
    await extra[name]?.(page);
    // Routes, areas and the last map tiles arrive after the page does.
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(6000);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${RAW}/${name}.png` });
    console.log('took', name);
    await page.close();
  }
  await browser.close();
}

/** A label in a white pill, drawn over a picture. */
const label = (text, width, height) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="14" y="${height - 56}" rx="19" width="${width - 28}" height="38" fill="#ffffff" fill-opacity="0.92"/><text x="${width / 2}" y="${height - 31}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="19" font-weight="700" fill="#14201a">${text.replace(/&/g, '&amp;')}</text></svg>`,
  );

for (const [slug, { shot, pair, labels, crop = DEFAULT_CROP }] of Object.entries(CARDS)) {
  const raw = `${RAW}/${shot}.png`;
  if (!existsSync(raw)) continue;
  const box = Object.fromEntries(Object.entries(crop).map(([key, value]) => [key, value * SCALE]));
  if (pair) {
    // Two halves side by side, each named.
    const half = { width: (CARD.width - 4) / 2, height: CARD.height };
    const halves = await Promise.all(
      [raw, `${RAW}/${pair}.png`].map(async (file, i) => ({
        input: await sharp(await sharp(file).extract(box).resize(half).png().toBuffer())
          .composite([{ input: label(labels[i], half.width, half.height) }])
          .png()
          .toBuffer(),
        left: i * (half.width + 4),
        top: 0,
      })),
    );
    await sharp({ create: { ...CARD, channels: 3, background: '#ffffff' } })
      .composite(halves)
      .webp({ quality: 74 })
      .toFile(`public/cards/${slug}.webp`);
    console.log('card', slug);
    continue;
  }
  await sharp(raw).extract(box).resize(CARD).webp({ quality: 74 }).toFile(`public/cards/${slug}.webp`);
  console.log('card', slug);
}

// The top of the page shows the whole tool, panel and map.
await sharp(`${RAW}/delivery-plan.png`)
  .extract({ left: 0, top: 56 * SCALE, width: 1040 * SCALE, height: 650 * SCALE })
  .resize({ width: 1200 })
  .webp({ quality: 76 })
  .toFile('public/home/hero.webp');
console.log('hero');
