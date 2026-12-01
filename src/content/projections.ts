import type { ToolPageText } from '../shared/site/ToolPageText';

export const PROJECTIONS_PAGE: ToolPageText = {
  article: 'map-projections',
  title: 'Map projection explorer: compare 18 projections and their distortion | MapShowcase',
  description:
    'See the world in Mercator, Equal Earth, Robinson, Winkel Tripel, a globe and more, side by side, with circles and readings that show the distortion.',
  quickSteps: ['Choose a projection', 'Compare it with another', 'Show the distortion'],
  steps: [
    'Choose a projection from the list. Its panel says what it keeps true, who made it and when to avoid it.',
    'Choose a second under “Compare with” to see them one above the other.',
    'Tick “Equal circles”: every circle is the same size on the Earth, so its shape and size on the map show the distortion.',
    'Drag a map to put another place in the middle. Point at it to read the stretch of area and the error in angles there.',
    'Paste your own data to draw it on the map, save the map as SVG or PNG, or copy the d3 code.',
  ],
  figures: [
    {
      name: 'projections',
      alt: 'Two world maps, Equal Earth above Mercator, each covered in circles that show distortion',
      caption: 'Equal Earth keeps areas true; Mercator keeps shapes and blows up the far north and south.',
    },
  ],
  method:
    'The maps are drawn in your browser with the d3-geo and d3-geo-projection libraries from Natural Earth’s coastlines. The distortion readings are worked out by projecting tiny steps north and east of the place and measuring how they come out.',
  faq: [
    {
      question: 'Is there a best projection?',
      answer:
        'No. A flat map cannot keep both areas and shapes true. Choose by what matters: Equal Earth or Mollweide to compare areas, Mercator for streets and bearings, Winkel Tripel or Robinson for a general world map.',
    },
    {
      question: 'Why do web maps use Mercator?',
      answer:
        'It keeps angles true, so streets meet at right angles and north is up everywhere, and its square tiles are easy to cut and join.',
    },
    {
      question: 'Is my data uploaded?',
      answer: 'No. It is read and drawn in your browser, and is not put in the page address.',
    },
  ],
};
