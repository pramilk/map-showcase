import { expect, test } from '@playwright/test';

const PATH = '/guess-the-outline/';

test('plays a round: an outline, four names, then where the place is', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Guess the outline');

  const start = page.getByRole('button', { name: /Start a round/ });
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page.getByRole('img', { name: 'The outline of a country to be guessed' })).toBeVisible();
  await expect(page.getByText('of 10')).toBeVisible();

  // Any name will do: either way the answer is told, and where it is.
  await page.getByRole('region', { name: 'The question' }).getByRole('button').first().click();
  await expect(page.getByRole('status')).toContainText('It is');
  await expect(page.getByRole('img', { name: /^Where / })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Question 2')).toBeVisible();
  // Nothing of the round is in the address.
  expect(new URL(page.url()).hash).toBe('');
  expect(errors).toEqual([]);
});

test('guesses the states of the United States', async ({ page }) => {
  await page.goto(PATH);
  // The choices are cards, which is what a visitor clicks.
  await page.locator('label').filter({ hasText: 'of the United States' }).click();
  const start = page.getByRole('button', { name: /Start a round/ });
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page.getByRole('heading', { name: 'Which state is this?' })).toBeVisible();
});
