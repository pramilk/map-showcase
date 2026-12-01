import { expect, test } from '@playwright/test';

test('home page lists demos, links to the live one and loads no map', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Maps you can put to work');
  await expect(page.getByText('Coming soon').first()).toBeVisible();
  expect(scripts).toEqual([]);

  await page.getByRole('link', { name: /Distance and bearing calculator/ }).click();
  await expect(page).toHaveURL(/distance-bearing-calculator/);
});

test('publishes robots.txt and a sitemap', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('sitemap-index.xml');
  expect((await request.get('/sitemap-index.xml')).ok()).toBe(true);
});
