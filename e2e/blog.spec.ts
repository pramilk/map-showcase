import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('the header leads to the blog, and each article is a page with its own metadata', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Blog' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');

  await page.getByRole('link', { name: /What PMTiles is/ }).click();
  await expect(page).toHaveURL(/\/blog\/what-is-pmtiles\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('What PMTiles is');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/blog\/what-is-pmtiles\/$/);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

  await page.getByRole('link', { name: 'how travel time areas are calculated' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('travel time areas');

  // Each article leads to the others.
  const others = page.getByRole('navigation', { name: 'Other articles' });
  await expect(others.getByRole('link')).toHaveCount(2);
  await others.getByRole('link', { name: /Dijkstra/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dijkstra');
});
