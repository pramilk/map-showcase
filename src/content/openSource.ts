export interface Credit {
  name: string;
  url: string;
  license: string;
  use: string;
  /** npm package names this entry covers. */
  packages: readonly string[];
}

/** Software the site ships or is built with. A test keeps it in step with package.json. */
export const SOFTWARE: readonly Credit[] = [
  {
    name: 'MapLibre GL JS',
    url: 'https://maplibre.org',
    license: 'BSD-3-Clause',
    use: 'Interactive maps',
    packages: ['maplibre-gl'],
  },
  {
    name: 'PMTiles',
    url: 'https://docs.protomaps.com/pmtiles/',
    license: 'BSD-3-Clause',
    use: 'Reading map data archives',
    packages: ['pmtiles'],
  },
  {
    name: 'd3-contour',
    url: 'https://d3js.org/d3-contour',
    license: 'ISC',
    use: 'Outlines of travel time areas and of night',
    packages: ['d3-contour'],
  },
  {
    name: 'd3-geo',
    url: 'https://d3js.org/d3-geo',
    license: 'ISC',
    use: 'Finding which country a point is in',
    packages: ['d3-geo'],
  },
  {
    name: 'd3-geo-projection',
    url: 'https://github.com/d3/d3-geo-projection',
    license: 'ISC',
    use: 'Map projections',
    packages: ['d3-geo-projection'],
  },
  {
    name: 'Astronomy Engine',
    url: 'https://github.com/cosinekitty/astronomy',
    license: 'MIT',
    use: 'Where the sun and moon are, for eclipses',
    packages: ['astronomy-engine'],
  },
  {
    name: 'ColorBrewer colours',
    url: 'https://colorbrewer2.org/',
    license: 'Apache-2.0',
    use: 'Choropleth maps. This product includes color specifications and designs developed by Cynthia Brewer',
    packages: [],
  },
  {
    name: 'Astro',
    url: 'https://astro.build',
    license: 'MIT',
    use: 'Page building and sitemap',
    packages: ['astro', '@astrojs/react', '@astrojs/sitemap'],
  },
  {
    name: 'React',
    url: 'https://react.dev',
    license: 'MIT',
    use: 'Interactive controls',
    packages: ['react', 'react-dom'],
  },
  { name: 'Tailwind CSS', url: 'https://tailwindcss.com', license: 'MIT', use: 'Styling', packages: [] },
  {
    name: 'Inter',
    url: 'https://rsms.me/inter/',
    license: 'OFL-1.1',
    use: 'Text typeface, packaged by Fontsource',
    packages: ['@fontsource-variable/inter'],
  },
  {
    name: 'Space Grotesk',
    url: 'https://github.com/floriankarsten/space-grotesk',
    license: 'OFL-1.1',
    use: 'Heading typeface, packaged by Fontsource',
    packages: ['@fontsource-variable/space-grotesk'],
  },
  { name: 'TypeScript', url: 'https://www.typescriptlang.org', license: 'Apache-2.0', use: 'Language', packages: [] },
  { name: 'Vitest', url: 'https://vitest.dev', license: 'MIT', use: 'Unit tests', packages: [] },
  { name: 'Playwright', url: 'https://playwright.dev', license: 'Apache-2.0', use: 'Browser tests', packages: [] },
  { name: 'Biome', url: 'https://biomejs.dev', license: 'MIT or Apache-2.0', use: 'Lint and format', packages: [] },
  {
    name: 'Wrangler',
    url: 'https://github.com/cloudflare/workers-sdk',
    license: 'MIT or Apache-2.0',
    use: 'Deployment',
    packages: [],
  },
];

export const MAP_DATA = [
  {
    name: 'OpenStreetMap',
    url: 'https://www.openstreetmap.org/copyright',
    note: 'Street map data, available under the Open Database License.',
  },
  { name: 'OpenFreeMap', url: 'https://openfreemap.org', note: 'Hosts the street basemap.' },
  { name: 'OpenMapTiles', url: 'https://openmaptiles.org', note: 'The basemap’s tile schema.' },
  {
    name: 'Bing Maps',
    url: 'https://learn.microsoft.com/en-us/bingmaps/rest-services/',
    note: 'Suggests addresses as you type, finds the position of the one chosen, and names the address of a point you place.',
  },
  {
    name: 'US Census Geocoder',
    url: 'https://geocoding.geo.census.gov/geocoder/',
    note: 'Finds the position of US street addresses where Bing Maps is not available.',
  },
  {
    name: 'AWS Terrain Tiles',
    url: 'https://registry.opendata.aws/terrain-tiles/',
    note: 'Elevation data, combined from several public sources.',
  },
  { name: 'Natural Earth', url: 'https://www.naturalearthdata.com', note: 'Public domain world coastline.' },
  {
    name: 'US Census Bureau state boundaries',
    url: 'https://github.com/topojson/us-atlas',
    note: 'The outlines of the states in the outline game, from the Census Bureau (a work of the US government) as packaged by us-atlas (ISC).',
  },
] as const;
