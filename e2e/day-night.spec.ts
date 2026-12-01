import { expect, test } from '@playwright/test';

const PATH = '/day-night-map/';

test('shows the times for a city at a chosen moment, and keeps them in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${PATH}#from=51.50000,-0.12000&d=2026-06-21&m=720&base=none`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Day and night map');
  await expect(page.getByRole('status')).toHaveText('Daylight');
  await expect(page.getByText('Sunrise', { exact: true })).toBeVisible();

  await page.getByLabel('Time of day').fill('0');
  await expect(page.getByRole('status')).toContainText(/Night|twilight/);
  await expect(page).toHaveURL(/d=2026-06-21&m=0&base=none/);
  await page.getByRole('button', { name: 'Now' }).click();
  await expect(page).not.toHaveURL(/d=2026/);
  expect(errors).toEqual([]);
});
