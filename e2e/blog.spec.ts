import { expect, test } from '@playwright/test';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the header leads to the blog, and each article is a page with its own metadata', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Blog' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'How the tools work',
      'Routing',
      'Map file formats',
      'Map projections',
      'Maps and data',
    ]);

    await page.getByRole('link', { name: /What PMTiles is/ }).click();
    await expect(page).toHaveURL(/\/blog\/what-is-pmtiles\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('What PMTiles is');
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/blog\/what-is-pmtiles\/$/);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

    await page.getByRole('article').getByRole('link', { name: 'isochrone article' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('travel time areas');

    // Each article leads to the others.
    const others = page.getByRole('navigation', { name: 'Other articles' });
    await expect(others.getByRole('link')).toHaveCount(30);
    await others.getByRole('link', { name: /^Dijkstra/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Dijkstra');
  });
});

test('plays the search animation and loads the pictures', async ({ page }) => {
  await page.goto('/blog/a-star-and-other-routing-algorithms/');
  const animation = page.locator('search-animation').first();
  await animation.getByRole('button', { name: 'Play A*' }).click();
  await expect(animation.getByText(/route of \d+ steps/)).toBeVisible();
  const picture = page.getByRole('img', { name: /A\* exploring around/ });
  await picture.scrollIntoViewIfNeeded();
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test('reads a height from the sample terrain tile', async ({ page }) => {
  await page.goto('/blog/how-the-elevation-tool-works/');
  const sample = page.locator('terrain-sample');
  const tile = sample.getByRole('img');
  await tile.scrollIntoViewIfNeeded();
  await expect.poll(() => tile.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256);
  const box = await tile.boundingBox();
  // High on Mount Rainier.
  await tile.click({ position: { x: ((box?.width ?? 0) * 82.5) / 256, y: ((box?.height ?? 0) * 128.5) / 256 } });
  await expect(sample.locator('p')).toHaveText(/^Pixel 82, 128: red \d+, green \d+, blue \d+ → 4,\d{3} m/);
});

test('steps through the pictures of a process, and plays the delivery search', async ({ page }) => {
  await page.goto('/blog/how-the-elevation-tool-works/');
  const player = page.locator('step-through');
  await expect(player.getByText(/^Step 1 of 4/)).toBeVisible();
  await expect(player.locator('img:visible')).toHaveCount(1);
  await player.getByRole('button', { name: 'Next' }).click();
  await expect(player.getByText(/^Step 2 of 4/)).toBeVisible();

  await page.goto('/blog/how-the-delivery-optimizer-works/');
  const animation = page.locator('order-animation');
  await animation.getByRole('button', { name: 'Play from the order entered' }).click();
  await expect(animation.getByText(/changes tried/)).toBeVisible();
});
