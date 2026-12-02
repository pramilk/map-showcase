import { expect, test } from '@playwright/test';

test('restyles the map from a click, keeps the design in the address and offers the style file', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/map-style-designer/#map=14.20/47.60890/-122.34120');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Map style designer');

  // A click lists the layers drawn there, and always the ground.
  const map = page.locator('canvas.maplibregl-canvas');
  await expect(map).toBeVisible();
  await page.waitForTimeout(2500);
  const box = (await map.boundingBox()) as { width: number; height: number };
  await map.click({ position: { x: box.width * 0.65, y: Math.min(box.height * 0.5, 300) } });
  const layers = page.getByRole('list', { name: 'Layers at the click' });
  await expect(layers).toBeVisible();
  await expect(layers.getByText('Land', { exact: true }).first()).toBeVisible();

  // A palette repaints the map and goes in the address.
  await page.getByRole('button', { name: 'Midnight' }).click();
  await expect.poll(() => page.url()).toContain('d=');
  await expect.poll(() => page.url()).toContain('from=fiord');

  // And the style can be downloaded.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download style' }).click();
  expect((await download).suggestedFilename()).toBe('map-style.json');
  expect(errors).toEqual([]);
});
