export interface Demo {
  slug: string;
  section: SectionId;
  title: string;
  summary: string;
  status: 'live' | 'planned';
}

/** Navigation and home page sections. */
export const SECTIONS = {
  routing: 'Routing',
  tools: 'Tools',
  places: 'Places',
  world: 'World',
  games: 'Games',
  live: 'Live data',
} as const;

export type SectionId = keyof typeof SECTIONS;

/** The single list behind the home page cards and demo page metadata. */
export const DEMOS: readonly Demo[] = [
  {
    slug: 'delivery-route-optimizer',
    section: 'routing',
    title: 'Delivery route optimizer',
    summary: 'The best order for one driver, with priorities and deadlines.',
    status: 'live',
  },
  {
    slug: 'travel-time-areas',
    section: 'routing',
    title: 'Travel time areas',
    summary: 'How far you can get on foot, by bike or by car.',
    status: 'live',
  },
  {
    slug: 'transit-reach-map',
    section: 'routing',
    title: 'Transit reach map',
    summary: 'How far buses and trains get you in Seattle, and the ways from A to B.',
    status: 'live',
  },
  {
    slug: 'distance-bearing-calculator',
    section: 'tools',
    title: 'Distance and bearing calculator',
    summary: 'Measure between points on a map, along great circles.',
    status: 'live',
  },
  {
    slug: 'elevation-profile',
    section: 'tools',
    title: 'Elevation profile',
    summary: 'The height of a place, or the climb along a path.',
    status: 'live',
  },
  {
    slug: 'geojson-viewer',
    section: 'tools',
    title: 'Map file viewer',
    summary: 'Open GeoJSON, KML, GPX and CSV; check and convert them.',
    status: 'live',
  },
  {
    slug: 'map-projection-explorer',
    section: 'world',
    title: 'Map projection explorer',
    summary: 'The world flattened 18 ways, and what each distorts.',
    status: 'live',
  },
  {
    slug: 'country-size-comparison',
    section: 'world',
    title: 'Country size comparison',
    summary: 'Drag countries to see how big they really are.',
    status: 'live',
  },
  {
    slug: 'choropleth-map-maker',
    section: 'tools',
    title: 'Choropleth map maker',
    summary: 'Colour a world map from your own numbers.',
    status: 'live',
  },
  {
    slug: 'disputed-borders-map',
    section: 'world',
    title: 'Disputed borders map',
    summary: 'How different countries draw contested borders.',
    status: 'live',
  },
  {
    slug: 'map-style-designer',
    section: 'tools',
    title: 'Map style designer',
    summary: 'Click the map to restyle it, then download the style.',
    status: 'live',
  },
  {
    slug: 'photo-location-map',
    section: 'tools',
    title: 'Photo location map',
    summary: 'Where your photos were taken, read on your device.',
    status: 'live',
  },
  {
    slug: 'poi-explorer',
    section: 'places',
    title: 'Places explorer',
    summary: 'Browse US places by category.',
    status: 'planned',
  },
  {
    slug: 'antipode-map',
    section: 'world',
    title: 'Antipode map',
    summary: 'What is on the other side of the world.',
    status: 'live',
  },
  {
    slug: 'day-night-map',
    section: 'world',
    title: 'Day and night map',
    summary: 'Where the sun is up, with sunrise and sunset times.',
    status: 'live',
  },
  {
    slug: 'eclipse-map',
    section: 'world',
    title: 'Eclipse map',
    summary: 'Where eclipses of the sun and moon can be seen.',
    status: 'live',
  },
  {
    slug: 'guess-the-outline',
    section: 'games',
    title: 'Guess the outline',
    summary: 'Name countries and US states from their shape alone.',
    status: 'live',
  },
  {
    slug: 'map-jigsaw',
    section: 'games',
    title: 'Map jigsaw puzzle',
    summary: 'Turn any place on the map into a puzzle of up to 500 pieces.',
    status: 'live',
  },
  {
    slug: 'earthquake-map',
    section: 'live',
    title: 'Earthquake map',
    summary: 'Recent earthquakes reported by USGS.',
    status: 'planned',
  },
];

export function demoBySlug(slug: string): Demo {
  const demo = DEMOS.find((candidate) => candidate.slug === slug);
  if (!demo) throw new Error(`Unknown demo: ${slug}`);
  return demo;
}
