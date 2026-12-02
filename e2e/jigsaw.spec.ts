import { expect, test } from '@playwright/test';

const PATH = '/map-jigsaw/#n=24&map=12.50/48.85660/2.35220';

test('takes a picture of the map, cuts it into pieces and lets them be placed', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Map jigsaw puzzle');

  const make = page.getByRole('button', { name: 'Make the puzzle' });
  await expect(make).toBeEnabled();
  await make.click();
  const puzzle = page.getByRole('region', { name: 'Your puzzle' });
  await expect(puzzle).toBeVisible({ timeout: 60_000 });
  await expect(puzzle).toContainText('of 24 in place');
  await expect(page.getByRole('img', { name: /The puzzle table/ })).toBeVisible();

  // The pieces were drawn: the table is not blank.
  const painted = await page.locator('canvas[aria-label^="The puzzle table"]').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(
      0,
      0,
      canvas.width,
      canvas.height,
    );
    let coloured = 0;
    for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 200) coloured++;
    return coloured;
  });
  expect(painted).toBeGreaterThan(2000);

  await page.getByRole('button', { name: 'Place one for me' }).click();
  await expect(puzzle).toContainText('1 of 24 in place');
  await page.getByRole('button', { name: 'Peek at the picture' }).click();
  await expect(page.getByRole('button', { name: 'Hide the picture' })).toBeVisible();
  expect(errors).toEqual([]);
});
