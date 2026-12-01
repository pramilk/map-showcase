import { expect, test } from '@playwright/test';

const PATH = '/eclipse-map/';

test('draws a chosen eclipse and gives the times at a place', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${PATH}#e=2024-04-08&from=32.78000,-96.80000&base=none`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Eclipse map');
  await expect(page.getByText('Total here, 100% of the sun covered.')).toBeVisible();
  // The worker has drawn it when the waiting message has gone.
  await expect(page.getByText('Drawing the eclipse…')).toBeHidden();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.getByRole('radio', { name: 'Of the moon' }).check({ force: true });
  await expect(page).toHaveURL(/#type=lunar/);
  expect(errors).toEqual([]);
});
