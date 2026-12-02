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

  const table = page.locator('canvas[aria-label^="The puzzle table"]');
  /** The middle of a solid patch of some piece, in CSS pixels of the page. */
  const somePiece = async () => {
    const found = await table.evaluate((canvas: HTMLCanvasElement) => {
      const { width, height } = canvas;
      const { data } = (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, width, height);
      const solid = (x: number, y: number) => (data[(y * width + x) * 4 + 3] ?? 0) > 250;
      const r = Math.round(6 * window.devicePixelRatio);
      for (let y = r; y < height - r; y += 7)
        for (let x = r; x < width - r; x += 7)
          if (solid(x, y) && solid(x - r, y) && solid(x + r, y) && solid(x, y - r) && solid(x, y + r)) {
            const box = canvas.getBoundingClientRect();
            return { x: box.left + x / (width / box.width), y: box.top + y / (height / box.height) };
          }
      return null;
    });
    expect(found).not.toBeNull();
    return found as { x: number; y: number };
  };
  // A touch screen has no pointer to show, so the hand is checked only where there is a mouse.
  const mouse = !test.info().project.name.includes('phone');
  const cursor = () => (mouse ? table.evaluate((canvas) => canvas.style.cursor) : Promise.resolve('skipped'));
  const hand = (shape: string) => (mouse ? shape : 'skipped');
  const hint = page.getByText('Press on a piece and drag it.');
  await expect(hint).toBeVisible();
  // On a phone the table is above the panel; it is brought into view when the puzzle is made.
  await expect(table).toBeInViewport();
  // The scroll is smooth: wait for it to end, or the pieces are measured where they were a moment ago.
  let last = Number.NaN;
  await expect
    .poll(async () => {
      const top = await table.evaluate((canvas) => canvas.getBoundingClientRect().top);
      const still = top === last;
      last = top;
      return still;
    })
    .toBe(true);

  /** A fingerprint of what the table shows, to tell that something moved. */
  const picture = () =>
    table.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      );
      let sum = 0;
      for (let i = 3; i < data.length; i += 4 * 13) sum = (sum * 31 + (data[i] ?? 0)) % 1_000_000_007;
      return sum;
    });
  /** Presses at one point and lets go at another: with the mouse, or on a phone with a real finger. */
  const drag = async (from: { x: number; y: number }, by: { x: number; y: number }) => {
    if (mouse) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await expect.poll(cursor).toBe('grabbing');
      await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 6 });
      await page.mouse.up();
      return;
    }
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await touch('touchStart', from.x, from.y);
    for (let step = 1; step <= 6; step++)
      await touch('touchMove', from.x + (by.x * step) / 6, from.y + (by.y * step) / 6);
    await touch('touchEnd');
  };

  // Pointing at a piece shows a hand; pressing and dragging carries it.
  const piece = await somePiece();
  await page.mouse.move(piece.x, piece.y);
  await expect.poll(cursor).toBe(hand('grab'));
  const before = await picture();
  await drag(piece, { x: 60, y: 40 });
  await expect(hint).toBeHidden();
  expect(await picture()).not.toBe(before);

  // Zoomed in, the table is drawn larger, and a piece is still found under the pointer and can be carried: before,
  // that needed luck, as the zoom was applied to the outlines but not to the point.
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  const zoomed = await somePiece();
  await page.mouse.move(zoomed.x, zoomed.y);
  await expect.poll(cursor).toBe(hand('grab'));
  const zoomedBefore = await picture();
  await drag(zoomed, { x: -50, y: 30 });
  await expect.poll(picture).not.toBe(zoomedBefore);

  await page.getByRole('button', { name: 'Place one for me' }).click();
  await expect(puzzle).toContainText('1 of 24 in place');
  await page.getByRole('button', { name: 'Peek at the picture' }).click();
  await expect(page.getByRole('button', { name: 'Hide the picture' })).toBeVisible();
  expect(errors).toEqual([]);
});
