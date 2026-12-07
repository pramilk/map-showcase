import { gzipSync } from 'node:zlib';
import { expect, type Page, test } from '@playwright/test';
import { gtfsToDay } from '../src/features/transit/build/gtfsToDay';
import { encodeTransitDay } from '../src/features/transit/domain/transitFormat';
import { SAMPLE_FILES, sampleFeed } from '../src/features/transit/testing/sampleFeed';

const PATH = '/transit-reach-map/';
/** Pike Place Market: the sample network is moved so its first stop is there. */
const LAT = 47.6097;
const LON = -122.3422;

/** The made-up sample feed, moved to Seattle, served as the site serves the real timetables. */
async function serveSample(page: Page) {
  const stops = (SAMPLE_FILES['stops.txt'] ?? '').replace(
    /^([^,]+,[^,]+),(-?[\d.]+),(-?[\d.]+)/gm,
    (line, head: string, lat: string, lon: string) =>
      head === 'stop_id,stop_name'
        ? line
        : `${head},${(LAT + Number(lat)).toFixed(4)},${(LON + Number(lon)).toFixed(4)}`,
  );
  const day = gtfsToDay([sampleFeed({ ...SAMPLE_FILES, 'stops.txt': stops })], { region: 'seattle', date: '20261209' });
  const file = 'weekday-test.bin.gz';
  const manifest = {
    region: 'seattle',
    builtOn: '2026-12-02',
    validFrom: day.validFrom,
    validUntil: day.validUntil,
    days: [{ kind: 'weekday', date: day.date, file, bytes: 0 }],
  };
  const body = gzipSync(encodeTransitDay(day));
  await page.route('**/data/transit/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('/seattle/manifest.json')) return route.fulfill({ json: manifest });
    if (url.endsWith(`/seattle/${file}`)) return route.fulfill({ body, contentType: 'application/octet-stream' });
    return route.fulfill({ status: 404, body: 'Not found' });
  });
}

test('maps how far transit gets you, and keeps the choices in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await serveSample(page);
  await page.goto(`${PATH}#base=none`);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Transit reach map');

  await page.getByRole('button', { name: /Pike Place Market, Seattle/ }).click();
  await expect(page.getByText(/9 December 2026, a typical weekday/)).toBeVisible();
  await page.getByRole('radio', { name: '30' }).check({ force: true });
  await expect(page).toHaveURL(/#from=47\.60970,-122\.34220&t=30&base=none/);
  await expect(page.getByText('Minutes to get there')).toBeVisible();
  // A Sunday timetable does not exist for the sample, and the page says so.
  await page.getByRole('radio', { name: 'Sun' }).check({ force: true });
  await expect(page.getByRole('alert')).toHaveText('There is no Sunday service in this area.');
  expect(errors).toEqual([]);
});

test('plans a trip with a change, step by step', async ({ page }) => {
  await serveSample(page);
  // From Alpha to Echo, leaving just before the buses: the quickest is to walk to Bravo for the cross bus.
  await page.goto(`${PATH}#mode=trip&from=47.60970,-122.34220&to=47.59970,-122.33220&at=07:55&lines=1&base=none`);
  const option = page.getByRole('button', { name: /arrive 8:12 am/ }).first();
  // The walks are found along the streets first, which can take a while on a busy machine.
  await expect(option).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  await expect(page.getByText('Bus towards Echo')).toBeVisible();
});

test('plans a trip to arrive by a time, and keeps the choice in the address', async ({ page }) => {
  await serveSample(page);
  await page.goto(`${PATH}#mode=trip&from=47.60970,-122.34220&to=47.59970,-122.33220&at=07:55&base=none`);
  await expect(page.getByRole('button', { name: /arrive 8:12 am/ }).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole('radio', { name: 'Arrive by' }).check({ force: true });
  await page.getByLabel('Time to arrive by').fill('08:15');
  await expect(page).toHaveURL(/when=arrive&at=08:15/);
  // The latest way that arrives in time: the walk to Bravo for the cross bus, as one bus beats two leaving at 8:00.
  await expect(page.getByRole('button', { name: /Leave 7:56 am, arrive 8:12 am/ })).toHaveAttribute(
    'aria-pressed',
    'true',
    { timeout: 20_000 },
  );
  await page.getByRole('slider', { name: 'Longest walk to a stop, in minutes' }).fill('45');
  await expect(page).toHaveURL(/walk=45/);
});

test('turns on live times, and keeps them in the address', async ({ page }) => {
  await serveSample(page);
  // A Wednesday morning in Seattle: live data is read against today's timetable, and the sample has only weekdays.
  await page.clock.setFixedTime(new Date('2026-12-09T16:00:00Z'));
  await page.goto(`${PATH}#from=47.60970,-122.34220&base=none`);
  // Once the map of the start is drawn, the page is listening.
  await expect(page.getByText(/9 December 2026, a typical weekday/)).toBeVisible();
  // The switch is a visually hidden input inside a card: press the card, as a person would.
  await page.getByText('Live times', { exact: true }).click();
  await expect(page).toHaveURL(/live=1/);
});

test('says when the timetable cannot be loaded', async ({ page }) => {
  await page.route('**/data/transit/**', (route) => route.abort());
  await page.goto(`${PATH}#from=47.60970,-122.34220&base=none`);
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
});
