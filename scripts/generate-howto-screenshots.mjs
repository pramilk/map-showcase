// Takes the pictures shown under "How to use it" from a running copy of the site and writes them to public/howto/.
// Run after a tool's appearance changes: node scripts/generate-howto-screenshots.mjs [site address] [name to retake]
// The places are public landmarks. The map in each picture carries its own attribution.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const site = process.argv[2] ?? 'https://map-showcase.pramilk.workers.dev';
const only = process.argv[3];
const FOLDER = 'public/howto';
const SIZE = { width: 1100, height: 700 };

const button = (page, name) => page.getByRole('button', { name, exact: true });

/** The delivery example, planned. */
async function planExample(page) {
  await button(page, 'Show an example in Seattle').click();
  await page.getByRole('button', { name: 'Share route' }).waitFor({ timeout: 90_000 });
}

const SHOTS = [
  { name: 'delivery-plan', path: '/delivery-route-optimizer/', act: planExample },
  {
    name: 'delivery-options',
    path: '/delivery-route-optimizer/',
    act: async (page) => {
      await planExample(page);
      await page.getByRole('list', { name: 'Stops' }).locator('button[aria-expanded]').first().click();
    },
  },
  {
    name: 'delivery-share',
    path: '/delivery-route-optimizer/',
    act: async (page) => {
      await planExample(page);
      await button(page, 'Share route').click();
    },
  },
  {
    name: 'distance',
    path: '/distance-bearing-calculator/#p=47.60970,-122.34220;47.62050,-122.34930;47.62560,-122.33670&mode=walk',
  },
  { name: 'elevation', path: '/elevation-profile/#p=47.62050,-122.34930;47.63730,-122.35710;47.64640,-122.34370' },
  { name: 'geojson', path: '/geojson-viewer/#ex=flight' },
  { name: 'antipode', path: '/antipode-map/#from=40.42,-3.70' },
  { name: 'day-night', path: '/day-night-map/#from=51.50000,-0.12000&d=2026-06-21&m=1230' },
  { name: 'eclipse', path: '/eclipse-map/#e=2026-08-12&map=2.20/55/-15' },
  { name: 'projections', path: '/map-projection-explorer/#vs=mercator&tissot=1' },
  { name: 'country-size', path: '/country-size-comparison/#c=180;304:2,5&map=2.20/25/0' },
  { name: 'choropleth', path: '/choropleth-map-maker/#ex=1' },
  { name: 'disputed', path: '/disputed-borders-map/#area=crimea&view=RU' },
  { name: 'photos', path: '/photo-location-map/', act: async (page) => button(page, 'Show an example trip').click() },
  { name: 'travel-time', path: '/travel-time-areas/#from=47.60970,-122.34220' },
];

mkdirSync(FOLDER, { recursive: true });
const browser = await chromium.launch();
for (const { name, path, act } of SHOTS.filter((shot) => !only || shot.name === only)) {
  const page = await browser.newPage({ viewport: SIZE, colorScheme: 'light' });
  await page.goto(`${site}${path}`, { waitUntil: 'networkidle' });
  await act?.(page);
  // Routes, areas and the last map tiles arrive after the page does.
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(6000);
  await page.mouse.move(0, 0);
  const png = await page.screenshot();
  await sharp(png).webp({ quality: 78 }).toFile(`${FOLDER}/${name}.webp`);
  console.log(name);
  await page.close();
}
await browser.close();
