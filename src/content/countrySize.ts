import type { ToolPageText } from '../shared/site/ToolPageText';

export const COUNTRY_SIZE_PAGE: ToolPageText = {
  article: 'how-country-size-comparison-works',
  title: 'Country size comparison: see the true size of countries | MapShowcase',
  description:
    'Drag countries across a web map to see their true size. Compare Greenland with Africa, move Russia to the equator and see how Mercator stretches the world.',
  quickSteps: ['Add a country', 'Drag it somewhere else', 'Compare true sizes'],
  steps: [
    'Add a country from the list, or press one of the ready-made comparisons.',
    'Drag the coloured shape anywhere. It keeps its true size on the globe, and the map stretches it as it would anything at that latitude.',
    'A dashed outline stays where the country really is. “Send home” puts it back.',
    'With two or more countries, the panel says how their true areas compare.',
    'The page address holds the countries and where you put them.',
  ],
  figures: [
    {
      name: 'country-size',
      alt: 'A web map with Greenland dragged over central Africa beside DR Congo, looking much smaller than at home',
      caption: 'Greenland carried to the equator: far smaller than its dashed outline in the north suggests.',
    },
  ],
  method:
    'Each country is rotated over the globe to its new place, which keeps its size and shape exactly, and then drawn on the Mercator web map. Areas are measured on the sphere from Natural Earth’s 1:110 million outlines.',
  faq: [
    {
      question: 'Why does Greenland look as big as Africa?',
      answer:
        'Web maps use Mercator, which enlarges everything away from the equator, about four times in area at 60° and more nearer the poles. Africa is about fourteen times the size of Greenland.',
    },
    {
      question: 'How accurate are the areas?',
      answer:
        'Within a few per cent for large countries. The outlines are simplified, and small islands and many coastal details are left out.',
    },
    {
      question: 'Why do some countries include faraway lands?',
      answer: 'The outlines follow the source data, in which some countries include their overseas regions.',
    },
  ],
};
