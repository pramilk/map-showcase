import type { ToolPageText } from '../shared/site/ToolPageText';

export const DISTANCE_PAGE: ToolPageText = {
  article: 'how-the-distance-tool-works',
  title: 'Distance and bearing calculator on a map | MapShowcase',
  description:
    'Click points on a street map to measure the distance and compass bearing between them. Distances follow the shortest path over the Earth.',
  quickSteps: ['Click the map to start', 'Add more points', 'Read distance and bearing'],
  steps: [
    'Click the map to drop your first point, or type a latitude and longitude.',
    'To find where a bearing leads, open “Go a distance on a bearing”: it adds the point that far from your last one.',
    'Add more points. Each one shows the distance and bearing from the point before it.',
    'Drag a point on the map to move it, and point at a line to see how far along it you are, how long it takes to get there, and how high the place is.',
    'Distances follow roads by car (Drive) at first. Switch to Walk or Bike, or Straight for the distance over the Earth; your choice is remembered for next time.',
    'Miles or kilometres can be chosen under Settings, at the top of the page.',
    'Copy the page address to share the same points and map view with someone else.',
  ],
  figures: [
    {
      name: 'distance',
      alt: 'A driving route through three numbered points in Seattle, with the total distance and each leg listed',
      caption: 'Three points measured along the roads by car, with the total and each leg.',
    },
  ],
  method:
    'Distances are geodesics on the WGS 84 ellipsoid, calculated with Vincenty’s formulae. They measure the shortest path over the Earth’s surface, not the distance by road. For nearly opposite points on the globe, a spherical approximation is used instead. Walk, Bike and Drive routes are found in your browser with the A* algorithm over OpenStreetMap roads.',
  faq: [
    {
      question: 'Is this the driving distance?',
      answer:
        'Yes, with Drive, which is where the page starts, for points close enough together. Straight is the path over the Earth’s surface, and roads are almost always longer. The page remembers which you chose last.',
    },
    {
      question: 'Why does a long line look curved?',
      answer: 'The shortest path on a globe is a great circle, which appears curved on a flat Web Mercator map.',
    },
    {
      question: 'Are my points sent anywhere?',
      answer:
        'The calculation runs in your browser and points are kept after the # in the address, which is not sent to our server. To show the street address beside a point, its position is sent through this site to Microsoft Bing Maps, and nothing is stored. When you point at the route, the terrain tile for that place is fetched from Amazon Web Services to give its height. With the street basemap, the map provider can see which area you view. Choose the “None (private)” map style to avoid that.',
    },
  ],
};
