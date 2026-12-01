import type { ToolPageText } from '../shared/site/ToolPageText';

export const ECLIPSE_PAGE: ToolPageText = {
  article: 'how-the-eclipse-map-works',
  title: 'Solar and lunar eclipse map, 1950 to 2100 | MapShowcase',
  description:
    'See where every solar and lunar eclipse from 1950 to 2100 can be watched, the path of totality, and the times at your place. Calculated in your browser.',
  quickSteps: ['Choose an eclipse', 'See where it passes', 'Pick your place'],
  steps: [
    'The page opens on the next eclipse of the sun. Choose another from the list, ten years at a time, or switch to eclipses of the moon.',
    'For the sun, darker shading means more of the disc is covered, and the orange band is where it is total or annular.',
    'For the moon, the shading shows where the moon is up while it happens.',
    'Click the map or type a city for the times there, and a picture of the sun at its most covered.',
    'Zoom the map to see whether your town is inside the band. The page address holds the eclipse and place.',
  ],
  figures: [
    {
      name: 'eclipse',
      alt: 'A world map with the path of a total solar eclipse in orange and shading where it is partial',
      caption: 'The total solar eclipse of 12 August 2026: the orange band is where the sun is wholly covered.',
    },
  ],
  method:
    'The positions of the sun and moon come from the Astronomy Engine library, and the shadow’s place on the ground is worked out from them in your browser. Times are good to within about a minute and the edges of the path to a few kilometres.',
  faq: [
    {
      question: 'Is it safe to look at a solar eclipse?',
      answer:
        'Only with proper eclipse glasses or a projection, except during the minutes of totality itself, when the sun is wholly covered. A partly covered sun can damage your eyes.',
    },
    {
      question: 'What is the difference between total and annular?',
      answer:
        'In a total eclipse the moon covers the whole sun. In an annular one the moon is a little too far away, and a ring of sun stays visible.',
    },
    {
      question: 'Does weather matter?',
      answer: 'Very much, and this page knows nothing about it.',
    },
    {
      question: 'Is my location sent anywhere?',
      answer: 'No. The calculation is in your browser. The street map is loaded for the area you look at.',
    },
  ],
};
