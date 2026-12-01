// Takes the pictures shown under "How to use it" from a running copy of the site and writes them to public/howto/.
// Run after a tool's appearance changes: node scripts/generate-howto-screenshots.mjs [site address] [name to retake]
// The places are public landmarks. The map in each picture carries its own attribution.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { SHOTS } from './toolShots.mjs';

const site = process.argv[2] ?? 'https://map-showcase.pramilk.workers.dev';
const only = process.argv[3];
const FOLDER = 'public/howto';
const SIZE = { width: 1100, height: 700 };

mkdirSync(FOLDER, { recursive: true });
const browser = await chromium.launch();
for (const { name, path, act } of SHOTS.filter((shot) => !shot.cardOnly && (!only || shot.name === only))) {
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
