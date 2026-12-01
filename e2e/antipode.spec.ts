import { expect, test } from '@playwright/test';

const PATH = '/antipode-map/';

test('finds what is on the other side of a city, and keeps it in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PATH);
  await expect(page.getByRole('group', { name: /World map with every land mass/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Antipode map');

  await page.getByLabel('City or latitude, longitude').fill('Madrid');
  await page.getByRole('button', { name: 'Go', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('New Zealand');
  await expect(page).toHaveURL(/#from=40\.\d+,-3\.\d+/);
  expect(errors).toEqual([]);
});
