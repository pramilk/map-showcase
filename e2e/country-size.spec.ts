import { expect, test } from '@playwright/test';

const PATH = '/country-size-comparison/';

test('compares countries and keeps them in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${PATH}#base=none`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Country size comparison');

  await page.getByRole('button', { name: 'Greenland and DR Congo' }).click();
  await expect(page.getByRole('status')).toContainText('times the size of Greenland');
  await expect(page).toHaveURL(/#c=180;304:-4,2&base=none/);
  expect(errors).toEqual([]);
});
