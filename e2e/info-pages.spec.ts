import { expect, test } from '@playwright/test';

test('the footer leads to the about and privacy pages and the support link', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('navigation', { name: 'Site' });
  await expect(footer.getByRole('link', { name: 'Buy me a coffee' })).toHaveAttribute(
    'href',
    'https://buymeacoffee.com/xqzdksauy8',
  );

  await footer.getByRole('link', { name: 'About' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About MapShowcase');
  await expect(page.getByRole('link', { name: 'MapLibre GL JS' })).toBeVisible();

  await footer.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
});
