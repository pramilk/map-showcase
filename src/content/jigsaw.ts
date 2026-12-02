import type { ToolPageText } from '../shared/site/ToolPageText';

export const JIGSAW_PAGE: ToolPageText = {
  article: 'how-the-map-jigsaw-works',
  title: 'Map jigsaw puzzle: turn any place on the map into a puzzle | MapShowcase',
  description:
    'Choose any place on the map, or let the site pick one, and play it as a jigsaw puzzle of 24 to 500 pieces. Real puzzle pieces that snap together, on your phone or computer.',
  quickSteps: ['Frame a place on the map', 'Choose the pieces', 'Put it together'],
  steps: [
    'Move and zoom the map until the frame holds the picture you want, or search for a city, or press “Surprise me”.',
    'Choose how many pieces: 24 for a quick one up to 500 for a long evening. Tick “Turned pieces” for a harder puzzle in which each piece must also be turned the right way up.',
    'Press “Make the puzzle”. The picture is taken, cut into pieces and laid out round the frame.',
    'To pick up a piece, point at it (the pointer becomes a hand) and press the mouse button, or put your finger on it. Keep pressing and drag it; let go to put it down. The piece you last touched glows yellow, and the arrow keys move it too.',
    'Let go of a piece beside one it fits, or near its place in the dashed frame, and it snaps in. Joined pieces move as one, and pieces in the frame stay there.',
    'With turned pieces, click or tap a piece without dragging to turn it a quarter turn, or press R, or use the ⟲ ⟳ buttons.',
    'Peek at the picture if you are stuck, or press “Place one for me”. Drag an empty part of the table to move it; pinch, use the wheel or + and − to zoom.',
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
        'Yes: put a finger on a piece and drag it, tap it to turn it if the pieces are turned, pinch to zoom, and drag the empty table to move it. Up to 60 pieces are comfortable on a phone; 500 are small, so zoom in to place them.',
    },
    {
      question: 'Can I turn the pieces?',
      answer:
        'Tick “Turned pieces” before making the puzzle. The pieces are then laid out turned by quarter turns, and a piece only fits, and only locks in the frame, once it is the right way up. Click or tap a piece to turn it, press R, or use the ⟲ ⟳ buttons.',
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
