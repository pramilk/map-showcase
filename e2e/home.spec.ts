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

test('switches theme and remembers it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();

  const button = page.getByRole('button', { name: /^Theme:/ });
  await expect(button).toHaveAccessibleName('Theme: system. Change to light');
  await button.click();
  await expect(page.locator('html')).toHaveAttribute('data-scheme', 'light');
  await button.click();
  expect(await background()).not.toBe(light);
  await page.goto('/about/');
  await expect(page.locator('html')).toHaveAttribute('data-scheme', 'dark');
  await expect(button).toHaveAccessibleName('Theme: dark. Change to system');

  await button.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-scheme', /./);
});

test('follows a dark device setting', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const color = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(color).toBe('rgb(15, 22, 19)');
});

test('the header leads to about, privacy and support', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('header');
  await expect(header.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about/');
  await expect(header.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy/');
  await expect(header.getByRole('link', { name: 'Buy me a coffee' })).toHaveAttribute('href', /buymeacoffee/);
});

test('each tool page leads to the article that explains it', async ({ page }) => {
  for (const tool of [
    'delivery-route-optimizer',
    'travel-time-areas',
    'transit-reach-map',
    'distance-bearing-calculator',
    'elevation-profile',
    'geojson-viewer',
    'antipode-map',
    'day-night-map',
    'eclipse-map',
    'map-projection-explorer',
    'country-size-comparison',
    'choropleth-map-maker',
    'disputed-borders-map',
    'photo-location-map',
    'guess-the-outline',
    'map-jigsaw',
    'map-style-designer',
  ]) {
    await page.goto(`/${tool}/#base=none`);
    await page.getByRole('link', { name: /The technical details/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/How |projection/i);
  }
});

test('publishes the files search engines and previews need', async ({ page, request }) => {
  for (const file of ['/llms.txt', '/rss.xml', '/manifest.webmanifest', '/social.png', '/apple-touch-icon.png']) {
    expect((await request.get(file)).ok(), file).toBe(true);
  }
  await page.goto('/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /social\.png$/);
  expect(await (await request.get('/robots.txt')).text()).toContain('sitemap-index.xml');
  expect((await request.get('/sitemap-index.xml')).ok()).toBe(true);
});
