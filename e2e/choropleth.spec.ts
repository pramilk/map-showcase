import { expect, test } from '@playwright/test';

const PATH = '/choropleth-map-maker/';

test('draws the example and keeps the choices in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Choropleth map maker');

  await page.getByRole('button', { name: 'Load an example' }).click();
  await expect(page.getByRole('img', { name: 'World map coloured by value' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('countries matched');
  await page.getByLabel('Group by').selectOption('jenks');
  await expect(page).toHaveURL(/#ex=1&by=jenks/);
  expect(errors).toEqual([]);
});
