import { expect, test } from '@playwright/test';

const PATH = '/map-projection-explorer/';

test('draws a chosen projection, compares it and keeps the choice in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Map projection explorer');
  const maps = page.getByRole('group', { name: /World map in the/ });
  await expect(maps).toHaveCount(1);

  await page.getByLabel('Projection', { exact: true }).selectOption('robinson');
  await page.getByLabel('Compare with').selectOption('mercator');
  await expect(maps).toHaveCount(2);
  await expect(page).toHaveURL(/#p=robinson&vs=mercator/);
  expect(errors).toEqual([]);
});
