import { expect, test } from '@playwright/test';

test('a missing page says so, offers the way home and can be told to stay', async ({ page }) => {
  const response = await page.goto('/no-such-place/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page is off the map');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  await expect(page.getByRole('link', { name: 'Elevation profile' })).toBeVisible();

  await page.getByRole('button', { name: 'Stay here' }).click();
  await expect(page.getByText('Taking you home')).toBeHidden();
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Maps you can put to work');
});
