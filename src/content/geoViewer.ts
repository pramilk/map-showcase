import type { ToolPageText } from '../shared/site/ToolPageText';

export const GEO_VIEWER_PAGE: ToolPageText = {
  article: 'how-the-geojson-viewer-works',
  title: 'Map file viewer: GeoJSON, KML, GPX, WKT and CSV on a map | MapShowcase',
  description:
    'Open GeoJSON, KML, GPX, WKT, CSV or an encoded polyline on a map, find its mistakes, fix swapped coordinates and convert it. Your file is not uploaded.',
  quickSteps: ['Open, drop or paste your data', 'Check it on the map', 'Fix it and convert it'],
  steps: [
    'Press “Open a file”, drop a file on the box, or paste its contents. “Examples…” loads one to try.',
    'The format is recognised from the contents. Choose it yourself if the guess is wrong.',
    'The summary counts the features, with their length and area, and says whether anything is wrong.',
    'Point at a shape for its details, or at a name to find its shape. Click either to keep it selected.',
    'If the data is in the wrong place, open “Check & fix” and try “Swap lat and lon”. “Repair shapes” closes open rings and fixes their winding.',
    'Open “Convert”, pick a format, then copy the result or save it as a file.',
    'For short data, the page address holds it, so the address shows the same thing to someone else.',
  ],
  figures: [
    {
      name: 'geojson',
      alt: 'The viewer showing a flight path and areas over the Atlantic, with a list of the features beside the map',
      caption: 'An example file on the map. Point at a shape for its details.',
    },
  ],
  method:
    'Every format is turned into GeoJSON in your browser, then checked against the rules of RFC 7946, the GeoJSON standard. Lengths and areas are worked out on a sphere, so they differ from survey figures by up to about half a percent.',
  faq: [
    {
      question: 'Is my file uploaded?',
      answer:
        'No. It is read in your browser. The street map behind it is loaded for the area you look at, so choose the “None (private)” map style if even that matters.',
    },
    {
      question: 'Which formats can it read and write?',
      answer:
        'It reads GeoJSON, KML, GPX, WKT and EWKT, CSV with latitude and longitude or WKT columns, and Google encoded polylines. It writes GeoJSON, KML, GPX, WKT, CSV and polylines.',
    },
    {
      question: 'Can it open KMZ or Shapefiles?',
      answer: 'Not yet. A KMZ is a zip file: unzip it and open the KML inside.',
    },
    {
      question: 'How large a file can it open?',
      answer: 'Up to 20 million characters, about 20 MB. Large files take a few seconds, mostly to draw.',
    },
    {
      question: 'Why is my data in the wrong place?',
      answer:
        'GeoJSON puts longitude before latitude, the other way round from how people usually say it. Coordinates in a projection such as UTM are in metres, not degrees, and must be converted first.',
    },
  ],
};
