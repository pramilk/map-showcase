import { expect, type Page, test } from '@playwright/test';

const PATH = '/delivery-route-optimizer/';

// Tests use the "None" basemap and refuse road data, so they need no network.
async function open(page: Page, fragment = 'base=none') {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/data/**', (route) => route.abort());
  await page.goto(`${PATH}#${fragment}`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  return errors;
}

const stops = (page: Page) => page.getByRole('list', { name: 'Stops' }).getByRole('listitem');

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the heading, instructions and metadata are in the HTML', async ({ page }) => {
    await page.goto(PATH);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Delivery route optimizer');
    await expect(page.getByRole('heading', { name: 'Frequently asked questions' })).toBeVisible();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', new RegExp(`${PATH}$`));
  });
});

test('takes pasted stops and rules, and recreates them from the address', async ({ page }) => {
  const errors = await open(page);
  await page.getByLabel('Type or paste places').fill('47.60,-122.33\n47.61,-122.34,Bakery\n47.62,-122.32,Florist');
  await page.getByRole('button', { name: /^(Add|Set start)$/ }).click();
  await expect(stops(page)).toHaveCount(3);

  await page.getByRole('button', { name: /Bakery/ }).click();
  await page.getByLabel('Priority: serve early if practical').check();
  await page.getByLabel('Arrive by').fill('10:30');
  await page.getByText('Shift', { exact: true }).click();
  await page.getByLabel('Return to start').uncheck();
  await expect(page).toHaveURL(
    /#from=47\.60000,-122\.33000&stops=47\.61000,-122\.34000,p,w:-630;47\.62000,-122\.32000&ret=0&base=none/,
  );
  expect(page.url()).not.toContain('Bakery');

  await page.reload();
  await expect(stops(page).nth(1)).toContainText('Priority');
  await expect(stops(page).nth(1)).toContainText('By 10:30 AM');
  // The address holds a whole run, so planning starts at once; with road data refused it says what went wrong.
  await expect(page.getByRole('alert')).toContainText('could not be planned');
  await expect(page.getByRole('button', { name: 'Find the best order' })).toBeEnabled();
  expect(errors).toEqual([]);
});

test('sets the start and a stop by clicking the map', async ({ page }) => {
  await open(page);
  // The coastline credit appears once the style has loaded.
  await expect(page.getByText('Natural Earth').first()).toBeAttached();
  const canvas = page.locator('.maplibregl-canvas');
  await expect(async () => {
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: (box?.width ?? 0) * 0.65, y: (box?.height ?? 0) * 0.4 } });
    await canvas.click({ position: { x: (box?.width ?? 0) * 0.8, y: (box?.height ?? 0) * 0.55 } });
    await expect(stops(page).nth(1)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(page.getByRole('button', { name: 'Find the best order' })).toBeEnabled();
});
