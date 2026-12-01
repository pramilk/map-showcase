import { expect, test } from '@playwright/test';

const PATH = '/geojson-viewer/';

test('reads typed data, reports on it and keeps it in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${PATH}#base=none`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Map file viewer');

  await page.getByLabel('GeoJSON, KML, GPX, WKT, CSV or polyline').fill('LINESTRING (-122.34 47.6, -122.33 47.61)');
  await expect(page.getByText('1 feature', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/#data=LINESTRING.*base=none/);
  await page.getByRole('tab', { name: 'Convert' }).click();
  await page.getByLabel('Output format').selectOption('kml');
  await page.getByText('Show the KML').click();
  await expect(page.locator('pre')).toContainText('<LineString>');
  expect(errors).toEqual([]);
});

test('opens a KML file', async ({ page }) => {
  await page.goto(`${PATH}#base=none`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  const kml =
    '<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><name>Depot</name><Point><coordinates>-122.3,47.6</coordinates></Point></Placemark></kml>';
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'places.kml', mimeType: 'text/xml', buffer: Buffer.from(kml) });
  await expect(page.getByRole('button', { name: /Depot/ })).toBeVisible();
});
