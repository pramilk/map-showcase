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
  await page.goto('/elevation-profile/#p=47.6,-122.33;47.62,-122.3&u=km&base=none');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Elevation profile');
  await expect(page.getByRole('img', { name: /Elevation profile, from/ })).toBeVisible();
  await expect(page.getByText('Climb', { exact: true })).toBeVisible();
  // The stand-in terrain is flat at 100 m.
  await expect(page.getByText('100 m lowest')).toBeVisible();
  expect(requests).toBeGreaterThan(0);
});
