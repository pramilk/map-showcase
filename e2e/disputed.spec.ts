import { expect, test } from '@playwright/test';

const PATH = '/disputed-borders-map/';

test('shows an area from a viewpoint and keeps it in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Disputed borders map');

  await page.getByRole('button', { name: 'Crimea, as Russia shows it' }).click();
  await expect(page.getByRole('status')).toContainText('Russia');
  await expect(page).toHaveURL(/#area=crimea&view=RU/);
  await expect(page.getByRole('region', { name: 'Disclaimer' })).toBeVisible();
  expect(errors).toEqual([]);
});
