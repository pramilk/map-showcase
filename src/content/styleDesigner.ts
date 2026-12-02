import type { ToolPageText } from '../shared/site/ToolPageText';

export const STYLE_DESIGNER_PAGE: ToolPageText = {
  article: 'how-the-map-style-designer-works',
  title: 'Map style designer: restyle a map by clicking it | MapShowcase',
  description:
    'Design your own map style. Click a road, a lake, a park or a name on a live map and change its colour, width or size; start from a palette; check the names can be read; download the MapLibre style file.',
  quickSteps: ['Start from a style', 'Click the map', 'Download the style'],
  steps: [
    'Choose a style to start from (Bright, Positron, Fiord or Liberty), or a ready-made palette such as Midnight or Sepia.',
    'Click anything on the map: a road, a lake, a park, a building, a name. The layers drawn at that spot are listed, each with what can be changed on it: colour, opacity, line width or text size, the outline round a name, or hiding it.',
    'Use the colours of everything to repaint a whole kind of thing at once, and the show and hide list to remove roads, buildings or names.',
    'Make the names bigger or fewer. The contrast check says which names are hard to read against what is behind them, and “Fix” makes them readable.',
    'Download the style as a MapLibre style file, or copy the page address to share the design. You can open a style file of your own to go on editing it.',
  ],
  figures: [
    {
      name: 'style-designer',
      alt: 'A map restyled in dark blue tones, with the list of layers under a click and their colour controls beside it',
      caption: 'A click on a road lists the layers that draw it, each with its own controls.',
    },
  ],
  method:
    'The map is drawn from a style: a list of layers, each saying which data to draw and how. A click asks the map which layers drew something at that spot. Your changes are laid over the style as a small design, and the result is given to the map, which updates only what changed.',
  faq: [
    {
      question: 'What is a MapLibre style?',
      answer:
        'A JSON file that says how to draw a map from vector tile data: its layers, their colours, widths and fonts. Any map made with MapLibre, or the older Mapbox GL, can use one.',
    },
    {
      question: 'Is my design saved?',
      answer:
        'It is kept in the page address, so the link shares it. A style you open from a file is not in the address, as it is too big; download your work to keep it.',
    },
    {
      question: 'Where do the base styles come from?',
      answer:
        'Bright, Positron, Fiord and Liberty are OpenFreeMap styles for OpenStreetMap data, free to use. The style file you download keeps their data credit, which any map made from it should show.',
    },
    {
      question: 'Is anything uploaded?',
      answer: 'No. A style file you open is read in your browser and goes nowhere.',
    },
  ],
};
