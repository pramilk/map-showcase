import type { ToolPageText } from '../shared/site/ToolPageText';

export const ELEVATION_PAGE: ToolPageText = {
  article: 'how-the-elevation-tool-works',
  title: 'Elevation finder and profile map | MapShowcase',
  description:
    'Click a map to find the elevation of a place, or draw a path to see its elevation profile, total climb and descent.',
  quickSteps: ['Click for the height of a place', 'Add points to make a path', 'See the profile and climb'],
  steps: [
    'Click the map, or type a latitude and longitude, to see the height there.',
    'Add more points to draw a path. The chart shows the height along it.',
    'The path follows walking routes by default. Switch to Bike or Drive, or Straight to ignore roads.',
    'Point at the route or the chart to see the height, distance and climb up to that place.',
    'Drag a point to move it. Choose kilometres under Settings, at the top of the page, for heights in metres.',
    'Copy the page address to share the path.',
  ],
  figures: [
    {
      name: 'elevation',
      alt: 'A walking path over Queen Anne hill in Seattle beside a chart of its height, with climb, descent and highest point',
      caption: 'A walk over a hill: the chart shows the height along the path, with the climb and descent.',
    },
  ],
  method:
    'Heights come from AWS Terrain Tiles, an open dataset in which each pixel of a map tile encodes a height. The path is sampled at about 200 evenly spaced places and each height is blended from the four nearest pixels. Longer paths use coarser tiles. Climb and descent ignore changes under 3 metres, which are usually noise.',
  faq: [
    {
      question: 'How accurate are the heights?',
      answer:
        'Expect errors of several metres, more in steep or forested terrain. Bridges, tunnels and buildings are not represented. Do not use it for engineering or aviation.',
    },
    {
      question: 'Why is a point on water below zero?',
      answer: 'The dataset includes the sea floor, so a point on the sea shows its depth as a negative height.',
    },
    {
      question: 'Does the path follow roads and paths?',
      answer:
        'Yes for Walk, Bike and Drive, using OpenStreetMap roads and paths. Straight ignores them. There is no live traffic, and road routes are limited by distance.',
    },
    {
      question: 'Who sees my path?',
      answer:
        'The calculation runs in your browser. Amazon Web Services, which hosts the terrain tiles, receives requests for the tiles along your path, and the basemap provider sees the area you view.',
    },
  ],
};
