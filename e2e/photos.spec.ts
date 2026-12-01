import { expect, test } from '@playwright/test';

const PATH = '/photo-location-map/';

test('explains that choosing a folder uploads nothing, in its own window, before the browser asks', async ({
  page,
}) => {
  await page.goto(PATH);
  await page.getByRole('button', { name: 'Choose a folder' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose a folder of photos' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Nothing is sent over the internet');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
});

test('shows the example trip on the map, keeping nothing of it in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Photo location map');

  await page.getByRole('button', { name: 'Show an example trip' }).click();
  await expect(page.getByRole('status')).toContainText('photos placed');
  await expect(page.getByRole('list', { name: 'Placed photos' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  expect(errors).toEqual([]);
});
