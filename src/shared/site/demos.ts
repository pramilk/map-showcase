export interface Demo {
  slug: string;
  section: SectionId;
  title: string;
  summary: string;
  /** SVG path for the card thumbnail, in a 260 x 120 box. */
  thumbnail: string;
  color: string;
  status: 'live' | 'planned';
}

/** Navigation and home page sections. */
export const SECTIONS = {
  routing: 'Routing',
  tools: 'Tools',
  places: 'Places',
  world: 'World',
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
    thumbnail: 'M20 85H60V40H150V85H210V40',
    color: '#b4460f',
    status: 'live',
  },
  {
    slug: 'travel-time-areas',
    section: 'routing',
    title: 'Travel time areas',
    summary: 'How far you can get on foot, by bike or by car.',
    thumbnail: 'M90 40L150 15L215 55L185 105L100 95Z',
    color: '#14513f',
    status: 'live',
  },
  {
    slug: 'distance-bearing-calculator',
    section: 'tools',
    title: 'Distance and bearing calculator',
    summary: 'Measure between points on a map, along great circles.',
    thumbnail: 'M20 100Q130 -20 240 90',
    color: '#7a3d8c',
    status: 'live',
  },
  {
    slug: 'elevation-profile',
    section: 'tools',
    title: 'Elevation profile',
    summary: 'The height of a place, or the climb along a path.',
    thumbnail: 'M10 100L55 70L90 85L140 25L175 65L205 50L250 95',
    color: '#c2490f',
    status: 'live',
  },
  {
    slug: 'geojson-viewer',
    section: 'tools',
    title: 'Map file viewer',
    summary: 'Open GeoJSON, KML, GPX and CSV; check and convert them.',
    thumbnail: 'M40 90L80 30L150 55L130 100Z',
    color: '#1f5fa8',
    status: 'live',
  },
  {
    slug: 'map-projection-explorer',
    section: 'world',
    title: 'Map projection explorer',
    summary: 'The world flattened 18 ways, and what each distorts.',
    thumbnail: 'M40 60C40 20 220 20 220 60S40 100 40 60M130 25V95M45 60H215',
    color: '#1f5fa8',
    status: 'live',
  },
  {
    slug: 'country-size-comparison',
    section: 'world',
    title: 'Country size comparison',
    summary: 'Drag countries to see how big they really are.',
    thumbnail: 'M30 30h80v60H30zM150 50h50v35h-50z',
    color: '#c2490f',
    status: 'live',
  },
  {
    slug: 'choropleth-map-maker',
    section: 'tools',
    title: 'Choropleth map maker',
    summary: 'Colour a world map from your own numbers.',
    thumbnail: 'M30 30h60v60H30zM100 40h60v40h-60zM170 25h60v70h-60z',
    color: '#14513f',
    status: 'live',
  },
  {
    slug: 'disputed-borders-map',
    section: 'world',
    title: 'Disputed borders map',
    summary: 'How different countries draw contested borders.',
    thumbnail: 'M20 30L110 25L130 80L40 95ZM130 80L230 40',
    color: '#a33a00',
    status: 'live',
  },
  {
    slug: 'photo-location-map',
    section: 'tools',
    title: 'Photo location map',
    summary: 'Where your photos were taken, read on your device.',
    thumbnail: 'M40 80h.1M90 50h.1M140 65h.1M200 35h.1',
    color: '#1f5fa8',
    status: 'live',
  },
  {
    slug: 'poi-explorer',
    section: 'places',
    title: 'Places explorer',
    summary: 'Browse US places by category.',
    thumbnail: 'M60 40h.1M90 60h.1M150 85h.1M165 45h.1M210 60h.1M120 25h.1',
    color: '#b4460f',
    status: 'planned',
  },
  {
    slug: 'antipode-map',
    section: 'world',
    title: 'Antipode map',
    summary: 'What is on the other side of the world.',
    thumbnail: 'M30 30h.1M230 90h.1M30 30L230 90',
    color: '#7a3d8c',
    status: 'live',
  },
  {
    slug: 'day-night-map',
    section: 'world',
    title: 'Day and night map',
    summary: 'Where the sun is up, with sunrise and sunset times.',
    thumbnail: 'M0 95C60 20 110 20 150 70S230 110 260 50',
    color: '#14231e',
    status: 'live',
  },
  {
    slug: 'eclipse-map',
    section: 'world',
    title: 'Eclipse map',
    summary: 'Where eclipses of the sun and moon can be seen.',
    thumbnail: 'M130 20a40 40 0 1 0 .1 0M150 30a34 34 0 1 0 .1 0',
    color: '#7a3d8c',
    status: 'live',
  },
  {
    slug: 'earthquake-map',
    section: 'live',
    title: 'Earthquake map',
    summary: 'Recent earthquakes reported by USGS.',
    thumbnail: 'M20 60H80L95 25L115 100L135 40L150 60H240',
    color: '#a8281c',
    status: 'planned',
  },
];

export function demoBySlug(slug: string): Demo {
  const demo = DEMOS.find((candidate) => candidate.slug === slug);
  if (!demo) throw new Error(`Unknown demo: ${slug}`);
  return demo;
}
