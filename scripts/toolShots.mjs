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
    path: '/distance-bearing-calculator/#p=47.60970,-122.34220;47.62050,-122.34930;47.62560,-122.33670&mode=walk',
  },
  { name: 'elevation', path: '/elevation-profile/#p=47.62050,-122.34930;47.63730,-122.35710;47.64640,-122.34370' },
  { name: 'geojson', path: '/geojson-viewer/#ex=flight' },
  { name: 'antipode', path: '/antipode-map/#from=40.42,-3.70' },
  { name: 'day-night', path: '/day-night-map/#from=51.50000,-0.12000&d=2026-06-21&m=1230' },
  { name: 'eclipse', path: '/eclipse-map/#e=2026-08-12&map=2.20/55/-15' },
  { name: 'projections', path: '/map-projection-explorer/#vs=mercator&tissot=1' },
  { name: 'country-size', path: '/country-size-comparison/#c=180;304:2,5&map=2.20/25/0' },
  { name: 'choropleth', path: '/choropleth-map-maker/#ex=1' },
  { name: 'disputed', path: '/disputed-borders-map/#area=crimea&view=RU' },
  { name: 'photos', path: '/photo-location-map/', act: async (page) => button(page, 'Show an example trip').click() },
  { name: 'travel-time', path: '/travel-time-areas/#from=47.60970,-122.34220' },
];
