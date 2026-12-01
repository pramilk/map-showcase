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
  // The panel, not the map: the total, the time and the first legs are what the tool is for.
  'distance-bearing-calculator': { shot: 'distance', crop: { left: 8, top: 280, width: 440, height: 275 } },
  // The panel: the climb, the descent and the height along the path.
  'elevation-profile': { shot: 'elevation', crop: { left: 8, top: 258, width: 440, height: 275 } },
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
  'photo-location-map': { shot: 'photos', crop: { left: 380, top: 170, width: 800, height: 500 } },
  'map-projection-explorer': { shot: 'projections', crop: { left: 520, top: 105, width: 640, height: 400 } },
  'country-size-comparison': { shot: 'country-size', crop: { left: 700, top: 440, width: 480, height: 300 } },
  'disputed-borders-map': { shot: 'disputed', crop: { left: 420, top: 100, width: 780, height: 487 } },
  'antipode-map': { shot: 'antipode', crop: { left: 430, top: 72, width: 460, height: 288 } },
  'day-night-map': { shot: 'day-night' },
  'eclipse-map': { shot: 'eclipse' },
};
const DEFAULT_CROP = { left: 400, top: 70, width: 800, height: 500 };

mkdirSync(RAW, { recursive: true });
mkdirSync('public/cards', { recursive: true });
mkdirSync('public/home', { recursive: true });

if (!cropOnly) {
  const browser = await chromium.launch();
  const wanted = new Set(Object.values(CARDS).map(({ shot }) => shot));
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

for (const [slug, { shot, crop = DEFAULT_CROP }] of Object.entries(CARDS)) {
  const raw = `${RAW}/${shot}.png`;
  if (!existsSync(raw)) continue;
  const box = Object.fromEntries(Object.entries(crop).map(([key, value]) => [key, value * SCALE]));
  await sharp(raw).extract(box).resize(CARD).webp({ quality: 74 }).toFile(`public/cards/${slug}.webp`);
  console.log('card', slug);
}

// The top of the page shows the whole tool, panel and map.
await sharp(`${RAW}/delivery-plan.png`).resize({ width: 1200 }).webp({ quality: 76 }).toFile('public/home/hero.webp');
console.log('hero');
