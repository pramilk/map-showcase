import type { ToolPageText } from '../shared/site/ToolPageText';

export const TRAVEL_TIME_PAGE: ToolPageText = {
  article: 'how-isochrones-are-so-fast',
  title: 'Travel time map: how far can you walk, bike or drive? | MapShowcase',
  description:
    'Free isochrone map: see the area you can reach on foot, by bike or by car within 1 to 30 minutes, anywhere in the US. Calculated in your browser.',
  quickSteps: ['Click your starting place', 'Set the travel time', 'Compare walk, bike and drive'],
  steps: [
    'Click the map where you start from. Drag the pin to move it.',
    'Slide to set the travel time, from 1 to 30 minutes.',
    'Walk, Bike and Drive start ticked; untick any you do not need. Each shows the ground it reaches, in the colour of its outline on the map.',
    'Miles or kilometres can be chosen under Settings, at the top of the page.',
    'Copy the page address to share the same place, time and map view.',
  ],
  figures: [
    {
      name: 'travel-time',
      alt: 'Outlines around central Seattle showing how far fifteen minutes goes on foot, by bike and by car',
      caption:
        'Fifteen minutes from one place: walking in green, cycling in brown and driving in red, with the area of each.',
    },
  ],
  method:
    'Your browser searches outwards from the pin over OpenStreetMap roads and paths until the time is used up, writes the times onto a grid, and traces the outline of the cells reached in time. Walking and cycling allow for hills; cycling and driving add delays for turns and signals.',
  faq: [
    {
      question: 'What is an isochrone?',
      answer: 'The line around everywhere you can reach from a place within a set time.',
    },
    {
      question: 'Does it include traffic or public transport?',
      answer: 'No. Times come from speed limits and typical delays. Buses, trains and ferries are not included.',
    },
    {
      question: 'Why does the area have holes and fingers?',
      answer:
        'It follows the roads and paths. Water, rail yards or a motorway with no crossing leave gaps, and fast roads reach further.',
    },
    {
      question: 'Is my location sent anywhere?',
      answer:
        'The calculation runs in your browser. This site sends it pieces of road data, which shows roughly which area you are looking at. The place is kept after the # in the address, which is not sent to our server.',
    },
  ],
};
