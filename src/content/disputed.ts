import type { ToolPageText } from '../shared/site/ToolPageText';

export const DISPUTED_PAGE: ToolPageText = {
  article: 'how-the-disputed-borders-map-works',
  title: 'Disputed borders map: how different countries draw them | MapShowcase',
  description:
    'Explore the world’s disputed territories and switch viewpoint to see how India, China, Russia, the United States and others show each one.',
  quickSteps: ['Choose an area', 'Switch viewpoint', 'Read both sides'],
  steps: [
    'Click a dashed area on the map, or find it in the list.',
    'The panel says who holds it and who claims it, and how each viewpoint shows it.',
    'Choose a viewpoint under “Show borders as” to recolour the whole map.',
    'Drag to pan and scroll to zoom. The page address holds the area and viewpoint.',
    'Save the map as SVG or PNG. The saved picture carries the disclaimer.',
  ],
  figures: [
    {
      name: 'disputed',
      alt: 'A map zoomed on Crimea with a dashed outline, beside a panel describing the dispute and each viewpoint',
      caption: 'Crimea as the Russian viewpoint draws it, with how other viewpoints show it.',
    },
  ],
  method:
    'The areas and national viewpoints come from Natural Earth, a public-domain map dataset, with a few corrections written into the code. The map is drawn in your browser.',
  faq: [
    {
      question: 'Does this site take a side?',
      answer:
        'No. It shows who holds each area on the ground according to the data, who claims it, and how the data records each viewpoint.',
    },
    {
      question: 'Are the viewpoints official government maps?',
      answer: 'No. They are a third-party summary and may be incomplete, simplified or out of date.',
    },
    {
      question: 'May I publish a saved map?',
      answer:
        'The data is public domain, but some countries restrict how their borders may be depicted. Check the law where you publish.',
    },
  ],
};
