// The tool pages as they are photographed for the site: where each opens, and what is done there first. Used by the
// scripts that take the how-to pictures and the home page pictures. The places are public landmarks.

export const button = (page, name) => page.getByRole('button', { name, exact: true });

/** The delivery example, planned. */
export async function planExample(page) {
  await button(page, 'Show an example in Seattle').click();
  await page.getByRole('button', { name: 'Share route' }).waitFor({ timeout: 90_000 });
}

export const SHOTS = [
  { name: 'delivery-plan', path: '/delivery-route-optimizer/', act: planExample },
  {
    name: 'delivery-options',
    path: '/delivery-route-optimizer/',
    act: async (page) => {
      await planExample(page);
      await page.getByRole('list', { name: 'Stops' }).locator('button[aria-expanded]').first().click();
    },
  },
  {
    name: 'delivery-share',
    path: '/delivery-route-optimizer/',
    act: async (page) => {
      await planExample(page);
      await button(page, 'Share route').click();
    },
  },
  {
    name: 'distance',
    path: '/distance-bearing-calculator/#p=47.60970,-122.34220;47.62050,-122.34930;47.62560,-122.33670',
  },
  // The Rattlesnake Ledge trail, from the lake to the ledge: a public hike whose climb shows on the terrain map.
  { name: 'elevation', path: '/elevation-profile/#p=47.43350,-121.76860;47.43540,-121.78380' },
  { name: 'geojson', path: '/geojson-viewer/#ex=flight' },
  { name: 'antipode', path: '/antipode-map/#from=40.42,-3.70' },
  { name: 'day-night', path: '/day-night-map/#from=51.50000,-0.12000&d=2026-06-21&m=1230' },
  { name: 'eclipse', path: '/eclipse-map/#e=2026-08-12&map=2.20/55/-15' },
  // Only for the home page card: the annular eclipse of February 2027, whose path crosses South America and the
  // Atlantic to Africa, with the shadow's bands on both.
  { name: 'eclipse-card', path: '/eclipse-map/#e=2027-02-06&map=2.10/-12/-35', cardOnly: true },
  // Only for the home page card: the panel for downtown Seattle on a December afternoon, beside the Pacific with the
  // day over it and night over Asia and Europe.
  {
    name: 'day-night-card',
    path: '/day-night-map/#from=47.60620,-122.33210&d=2026-12-02&m=783&map=1.50/22/-118',
    cardOnly: true,
  },
  { name: 'projections', path: '/map-projection-explorer/#vs=mercator&tissot=1' },
  { name: 'country-size', path: '/country-size-comparison/#c=180;304:2,5&map=2.20/25/0' },
  { name: 'choropleth', path: '/choropleth-map-maker/#ex=1' },
  { name: 'disputed', path: '/disputed-borders-map/#area=crimea&view=RU' },
  // Only for the home page card, which sets this view beside the one above.
  { name: 'disputed-ua', path: '/disputed-borders-map/#area=crimea&view=UA', cardOnly: true },
  {
    name: 'photos',
    path: '/photo-location-map/',
    act: async (page) => {
      await button(page, 'Show an example trip').click();
      // Joined in the order taken, the places read as a trip.
      await page.getByLabel('Join them in the order taken').check();
    },
  },
  {
    name: 'outline',
    path: '/guess-the-outline/',
    act: async (page) => {
      await page.getByRole('button', { name: /Start a round/ }).click();
      await page.getByRole('img', { name: 'The outline of a country to be guessed' }).waitFor();
    },
  },
  {
    name: 'jigsaw',
    path: '/map-jigsaw/#n=60&map=12.50/48.85660/2.35220',
    act: async (page) => {
      await page.getByRole('button', { name: 'Make the puzzle' }).click();
      await page.getByRole('region', { name: 'Your puzzle' }).waitFor({ timeout: 60_000 });
      // Part of the picture is put together, so that the picture can be seen taking shape.
      for (let i = 0; i < 16; i++) await page.getByRole('button', { name: 'Place one for me' }).click();
    },
  },
  {
    name: 'style-designer',
    path: '/map-style-designer/#map=14.20/47.60890/-122.34120',
    act: async (page) => {
      await page.getByRole('button', { name: 'Midnight' }).click();
      await page.waitForTimeout(2500);
      // A click on the map lists what is drawn there.
      await page.mouse.click(900, 360);
      await page.getByRole('list', { name: 'Layers at the click' }).waitFor();
    },
  },
  { name: 'travel-time', path: '/travel-time-areas/#from=47.60970,-122.34220' },
  { name: 'transit', path: '/transit-reach-map/#from=47.60970,-122.34220&map=11.30/47.6150/-122.2400' },
  // Without a view of its own, the page frames the journey.
  { name: 'transit-trip', path: '/transit-reach-map/#mode=trip&from=47.60970,-122.34220&to=47.65530,-122.30350' },
];
