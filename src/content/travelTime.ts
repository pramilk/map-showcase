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
    'Tick Walk, Bike and Drive to compare them. Each shows the ground it reaches, and its line on the map matches.',
    'Switch between miles, kilometres and nautical miles.',
    'Copy the page address to share the same place, time and map view.',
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
