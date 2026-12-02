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
  await expect(page.locator('strong')).toHaveText('69.17 mi');
  await expect(page).toHaveURL(/#p=0\.00000,0\.00000;0\.00000,1\.00000&base=none&map=/);
  expect(errors).toEqual([]);
});

test('adds a point when the map is clicked', async ({ page }) => {
  await open(page);
  // The coastline credit appears once the style has loaded.
  await expect(page.getByText('Natural Earth').first()).toBeAttached();
  await expect(async () => {
    const canvas = page.locator('.maplibregl-canvas');
    const box = await canvas.boundingBox();
    // Right of centre and above it: clear of the floating panel and the controls.
    await canvas.click({ position: { x: (box?.width ?? 0) * 0.65, y: (box?.height ?? 0) * 0.4 } });
    await expect(page.getByRole('list', { name: 'Points' })).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test('drags a point to a new place', async ({ page, isMobile }) => {
  test.skip(isMobile, 'uses a mouse');
  await open(page, 'p=0,0;0,1&base=none&map=7.00/0.00000/0.50000');
  await expect(page.getByText('Natural Earth').first()).toBeAttached();
  const total = page.locator('strong');
  await expect(total).toHaveText('69.17 mi');
  const box = await page.locator('.maplibregl-canvas').boundingBox();
  if (!box) throw new Error('no map');
  // The camera is centred between the points, in the part of the map right of the panel.
  const centre = { x: box.x + (box.width + 384) / 2, y: box.y + box.height / 2 };
  const halfLeg = (0.5 / 360) * 512 * 2 ** 7;
  // The move cursor shows the point is drawn and ready. Pressing sooner would pan the map instead.
  await expect(async () => {
    await page.mouse.move(centre.x, centre.y - 200);
    await page.mouse.move(centre.x + halfLeg, centre.y);
    await expect(page.locator('.maplibregl-canvas')).toHaveAttribute('style', /cursor: move/, { timeout: 500 });
  }).toPass();
  await page.mouse.down();
  await page.mouse.move(centre.x + halfLeg, centre.y - 120, { steps: 8 });
  await page.mouse.up();
  await expect(total).not.toHaveText('69.17 mi');
  await expect(page.getByRole('list', { name: 'Points' }).getByRole('listitem')).toHaveCount(2);
});

test('switches map style from the control on the map', async ({ page }) => {
  // A stand-in for the hosted style, so the test needs no network.
  await page.route('https://tiles.openfreemap.org/**', (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await open(page);
  await page.getByRole('button', { name: 'Map style' }).click();
  await expect(page.getByRole('radio', { name: 'None (private)' })).toBeChecked();
  await page.getByText('Positron').click();
  await expect(page).toHaveURL(/#base=positron&map=/);
  await expect(page.getByRole('radio', { name: 'Positron' })).toBeChecked();
});

test('the address recreates points, map style and camera', async ({ page, context }) => {
  await context.addInitScript(() => localStorage.setItem('distance-unit', 'km'));
  await open(page, 'p=0,0;0,1&base=none&map=7.00/0.00000/0.50000');
  await expect(page.locator('strong')).toHaveText('111.32 km');
  await expect(page).toHaveURL(/&map=7\.00\//);

  const copy = await context.newPage();
  await copy.goto(page.url());
  await expect(copy.locator('strong')).toHaveText('111.32 km');
  await expect(copy.locator('.maplibregl-ctrl-scale')).toContainText('km');
  await expect(copy).toHaveURL(page.url());
});

test('joins points by car by default and turns the slower road modes off for long distances', async ({ page }) => {
  await open(page, 'p=0,0;0,1&base=none');
  await expect(page.getByRole('radio', { name: 'Drive' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Walk' })).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'Straight' })).toBeEnabled();
});

test('remembers the way of travelling chosen last, for the next fresh page but not for a shared link', async ({
  page,
}) => {
  await open(page, 'base=none');
  await expect(page.getByRole('radio', { name: 'Drive' })).toBeChecked();
  // The radios are drawn as buttons over hidden inputs, so the visible label is what is clicked.
  await page.getByText('Straight', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Straight' })).toBeChecked();
  await open(page, 'base=none');
  await expect(page.getByRole('radio', { name: 'Straight' })).toBeChecked();
  // A link with points and no way of travelling was shared in the default one, and shows it.
  await open(page, 'p=47.6097,-122.3422;47.6205,-122.3493&base=none');
  await expect(page.getByRole('radio', { name: 'Drive' })).toBeChecked();
});

test('shows a scale bar that follows the units', async ({ page }) => {
  await open(page);
  const scale = page.locator('.maplibregl-ctrl-scale');
  await expect(scale).toContainText('mi');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog', { name: 'Settings' }).getByText('Kilometres').click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(scale).toContainText('km');
  // The choice is remembered.
  await page.reload();
  await expect(page.locator('.maplibregl-ctrl-scale')).toContainText('km');
});

test('zooms the map with the mouse wheel instead of scrolling the page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a mouse wheel is a desktop input');
  await open(page);
  const scale = page.locator('.maplibregl-ctrl-scale');
  await expect(scale).toContainText('mi');
  const before = await scale.textContent();
  await page.locator('.maplibregl-canvas').hover();
  await expect(async () => {
    await page.mouse.wheel(0, -600);
    expect(await scale.textContent()).not.toBe(before);
  }).toPass();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('says so when the street basemap cannot load', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
  await page.goto(PATH);
  await expect(page.getByRole('alert')).toContainText('could not load');
});
