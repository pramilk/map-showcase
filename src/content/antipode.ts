import type { ToolPageText } from '../shared/site/ToolPageText';

export const ANTIPODE_PAGE: ToolPageText = {
  article: 'how-the-antipode-map-works',
  title: 'Antipode map: what is on the other side of the world? | MapShowcase',
  description:
    'Pick a city or click the map to find its antipode, the point directly opposite on Earth, and see whether it is land or ocean. Runs in your browser.',
  quickSteps: ['Pick a city or click the map', 'Read what is opposite', 'Go to the other side'],
  steps: [
    'Type a city from the list or a latitude and longitude, or click the map.',
    'The panel says which country or ocean is on the other side, and the nearest land if it is water.',
    'Press “See the other side” to move the map there, and “Back to your side” to return.',
    'Drag either pin: the other follows.',
    'Orange shapes are the land from the other side of the world. Where orange covers land, you could dig from land to land.',
    'Copy the page address to share the place.',
  ],
  figures: [
    {
      name: 'antipode',
      alt: 'A world map with a pin in Spain and orange outlines of the land on the opposite side of the world',
      caption: 'Madrid and the view of what is opposite: the orange New Zealand lies over Spain.',
    },
  ],
  method:
    'The opposite point has the same latitude with the sign changed, and a longitude 180° away. Countries come from Natural Earth’s 1:110 million outlines, which are coarse: small islands are missing and coasts are approximate.',
  faq: [
    {
      question: 'What is an antipode?',
      answer: 'The point on the Earth’s surface directly opposite another, on a straight line through the centre.',
    },
    {
      question: 'Will I come out in China if I dig from the United States?',
      answer:
        'No. China and the United States are both north of the equator, and an antipode is always on the other side of it. The contiguous United States is almost entirely opposite the southern Indian Ocean.',
    },
    {
      question: 'Why does it say ocean when I expected an island?',
      answer: 'The country outlines are coarse and leave out small islands.',
    },
    {
      question: 'Is my location sent anywhere?',
      answer:
        'No. The calculation and the city list are in your browser. The street map is loaded for the area you look at; choose the “None (private)” map style to avoid that.',
    },
  ],
};
