import { expect, test } from '@playwright/test';

const PATH = '/travel-time-areas/';

test('chooses a start, time and ways of travelling, and keeps them in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // No network: road data is refused, so the page must say what went wrong.
  await page.route('**/data/**', (route) => route.abort());
  await page.goto(`${PATH}#base=none`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Travel time areas');

  await page.getByRole('button', { name: /Pike Place/ }).click();
  await page.getByLabel('Travel time in minutes').fill('20');
  await page.getByRole('checkbox', { name: /Drive/ }).uncheck();
  await expect(page).toHaveURL(/#from=47\.60970,-122\.34220&t=20&by=walk,bike&base=none/);
  await expect(page.getByRole('alert')).toContainText('could not be calculated');
  expect(errors).toEqual([]);
});
