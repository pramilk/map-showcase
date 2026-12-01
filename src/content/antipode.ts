import type { ToolPageText } from '../shared/site/ToolPageText';

export const ANTIPODE_PAGE: ToolPageText = {
  article: 'how-the-antipode-map-works',
  title: 'Antipode map: what is on the other side of the world? | MapShowcase',
  description:
    'Pick a city or click the map to find its antipode, the point directly opposite on Earth, and see whether it is land or ocean. Runs in your browser.',
  quickSteps: ['Pick a city or click the map', 'Read what is opposite', 'Go to the other side'],
  steps: [
    'Type a city from the list or a latitude and longitude, or click a globe or the world map.',
    'The panel says which country or ocean is on the other side, and the nearest land if it is water.',
    'The left globe shows your place and the right one the other side. Drag a globe to turn it, scroll to zoom.',
    'On the flat world map, orange shapes are the land from the other side. Where orange covers grey, you could dig from land to land.',
    '“Save SVG” and “Save PNG” keep a picture of the world map.',
    'Copy the page address to share the place.',
  ],
  figures: [
    {
      name: 'antipode',
      alt: 'Two globes showing Spain and New Zealand, above a world map with the opposite land drawn in orange',
      caption:
        'Madrid on one globe and its antipode in New Zealand on the other, above the whole world and its opposite.',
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
        'No. The calculation, the city list and the drawings are all in your browser, and no map tiles are loaded.',
    },
  ],
};
