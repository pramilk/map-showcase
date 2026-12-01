import { expect, type Page, test } from '@playwright/test';

const PATH = '/distance-bearing-calculator/';

// Tests use the self-hosted "None" basemap, so they need no network.
async function open(page: Page, fragment = 'base=none') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${PATH}#${fragment}`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  return errors;
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the heading, instructions and metadata are in the HTML', async ({ page }) => {
    await page.goto(PATH);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Frequently asked questions' })).toBeVisible();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new RegExp(`${PATH}$`));
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(2);
  });
});

test('measures typed points and keeps them in the address', async ({ page }) => {
  const errors = await open(page);
  const input = page.getByLabel('Latitude, longitude');
  for (const point of ['0, 0', '0, 1']) {
    await input.fill(point);
    await page.getByRole('button', { name: 'Add' }).click();
  }
  await expect(page.getByText('Total: 69.17 mi')).toBeVisible();
  await expect(page).toHaveURL(/#p=0\.00000,0\.00000;0\.00000,1\.00000&base=none$/);
  expect(errors).toEqual([]);
});

test('adds a point when the map is clicked', async ({ page }) => {
  await open(page);
  // The coastline credit appears once the style has loaded.
  await expect(page.getByText('Natural Earth').first()).toBeAttached();
  await expect(async () => {
    await page.locator('.maplibregl-canvas').click({ position: { x: 120, y: 120 } });
    await expect(page.getByRole('list', { name: 'Points' })).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test('says so when the street basemap cannot load', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
  await page.goto(PATH);
  await expect(page.getByRole('alert')).toContainText('could not load');
});
