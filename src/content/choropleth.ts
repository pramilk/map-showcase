import type { ToolPageText } from '../shared/site/ToolPageText';

export const CHOROPLETH_PAGE: ToolPageText = {
  article: 'how-the-choropleth-maker-works',
  title: 'Choropleth map maker: colour a world map from a CSV | MapShowcase',
  description:
    'Paste countries and values to make a colour-coded world map. Choose classes, colour-blind-safe palettes and a projection, then save SVG or PNG.',
  quickSteps: ['Paste countries and values', 'Choose colours and classes', 'Save the map'],
  steps: [
    'Paste a table with a country on each row and a number beside it, open a CSV file, or load the example.',
    'Countries are recognised by name, common alias or ISO code. Rows that do not match are listed.',
    'Choose how values are grouped into classes, how many, and the colours.',
    'Pick a projection and give the map a title.',
    'Save the map as SVG, which can be edited further, or as a PNG picture.',
  ],
  figures: [
    {
      name: 'choropleth',
      alt: 'A world map shaded by population with its legend, beside the table of values',
      caption: 'The example: population by country in five classes.',
    },
  ],
  method:
    'Your browser matches each row to a country outline from Natural Earth, groups the values into classes and colours each country with ColorBrewer or viridis colours. Nothing is uploaded.',
  faq: [
    {
      question: 'Which way of grouping should I use?',
      answer:
        'Quantiles for skewed data such as population or income, natural breaks when the data has clear groups, equal intervals when the values spread evenly.',
    },
    {
      question: 'Should I map totals or rates?',
      answer:
        'Rates or shares, almost always. A map of totals mostly shows where many people live, and large countries draw the eye.',
    },
    {
      question: 'Why is my country missing?',
      answer: 'The outlines are at a very small scale, and many small states and islands are not included.',
    },
    {
      question: 'May I use the maps I make?',
      answer:
        'The outlines are public domain. The ColorBrewer colours ask that their source be credited: “Colors from ColorBrewer by Cynthia Brewer”.',
    },
  ],
};
