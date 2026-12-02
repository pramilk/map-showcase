import type { ToolPageText } from '../shared/site/ToolPageText';

export const JIGSAW_PAGE: ToolPageText = {
  article: 'how-the-map-jigsaw-works',
  title: 'Map jigsaw puzzle: turn any place on the map into a puzzle | MapShowcase',
  description:
    'Choose any place on the map, or let the site pick one, and play it as a jigsaw puzzle of 24 to 500 pieces. Real puzzle pieces that snap together, on your phone or computer.',
  quickSteps: ['Frame a place on the map', 'Choose the pieces', 'Put it together'],
  steps: [
    'Move and zoom the map until the frame holds the picture you want, or search for a city, or press “Surprise me”.',
    'Choose how many pieces: 24 for a quick one up to 500 for a long evening.',
    'Press “Make the puzzle”. The picture is taken, cut into pieces and scattered on a table.',
    'Drag pieces to move them. Pieces that fit snap together and move as one, and a piece near its place in the frame locks there.',
    'Peek at the picture if you are stuck, or press “Place one for me”. Drag the table to move it; pinch or use the wheel to zoom.',
  ],
  figures: [
    {
      name: 'jigsaw',
      alt: 'A jigsaw table: part of a city map put together inside its frame, and loose pieces scattered around it',
      caption: 'Part way through a puzzle: the pieces in place are locked into the frame; the rest are on the table.',
    },
  ],
  method:
    'The map is photographed inside the frame, then cut along a grid into pieces whose tabs and blanks are curves that fit their neighbours exactly. Pieces closer than about a fifth of their size to a neighbour or their place snap to it.',
  faq: [
    {
      question: 'Does it work on a phone?',
      answer:
        'Yes: drag with a finger, pinch to zoom, and drag the table to move it. Up to 60 pieces are comfortable on a phone; 500 are small, so zoom in to place them.',
    },
    {
      question: 'Is the picture sent anywhere?',
      answer:
        'No. It is made in your browser from the map you see, and goes nowhere. The street map itself is loaded from OpenFreeMap as on every map of this site, and its credit is printed on the puzzle picture.',
    },
    {
      question: 'Can I save my puzzle and come back to it?',
      answer:
        'Not yet. A puzzle lasts while the page is open. The place and the number of pieces are kept in the page address, so a link makes a fresh puzzle of the same place.',
    },
    {
      question: 'Why does a piece lock in place?',
      answer:
        'To make it clear what is done. A piece, or a group of pieces, let go near where it belongs in the frame moves exactly to its place and can no longer be knocked out of it.',
    },
  ],
};
