import { expect, test } from '@playwright/test';
import { terrainTile } from './terrainTile';

test('profiles a path from the address', async ({ page }) => {
  let requests = 0;
  await page.route('https://s3.amazonaws.com/elevation-tiles-prod/**', (route) => {
    requests++;
    return route.fulfill({
      body: terrainTile(100),
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  await page.goto('/elevation-profile/#p=47.6,-122.33;47.62,-122.3&mode=line&u=km&base=none');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Elevation profile');
  await expect(page.getByRole('img', { name: /Elevation profile, from/ })).toBeVisible();
  await expect(page.getByText('Climb', { exact: true })).toBeVisible();
  // The stand-in terrain is flat at 100 m.
  await expect(page.getByText('100 m lowest')).toBeVisible();
  expect(requests).toBeGreaterThan(0);
});

test('walks by default, and says so when the road data cannot load', async ({ page }) => {
  await page.route('**/data/**', (route) => route.abort());
  await page.route('https://s3.amazonaws.com/elevation-tiles-prod/**', (route) => route.abort());
  await page.goto('/elevation-profile/#p=47.6,-122.33;47.605,-122.32&base=none');
  await expect(page.getByRole('radio', { name: 'Walk' })).toBeChecked();
  await expect(page.getByRole('alert').filter({ hasText: 'road data could not load' })).toBeVisible();
});
