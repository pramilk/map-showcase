import type { ToolPageText } from '../shared/site/ToolPageText';

export const DAY_NIGHT_PAGE: ToolPageText = {
  article: 'how-the-day-night-map-works',
  title: 'Day and night map: sunrise, sunset and twilight anywhere | MapShowcase',
  description:
    'See where it is day and night right now or on any date, with sunrise, sunset, twilight, day length and the moon for any place. Runs in your browser.',
  quickSteps: ['See day and night now', 'Pick a place', 'Move through time'],
  steps: [
    'The shading shows where it is twilight or night at this moment. The yellow dot is where the sun is overhead.',
    'Click the map, or type a city, to see the times for that place.',
    'Drag the slider to change the time, choose another date, or press “Play” to watch night move.',
    'Press “Now” to go back to the present.',
    'Copy the page address to share the place and moment.',
  ],
  figures: [
    {
      name: 'day-night',
      alt: 'A world map shaded where it is night, with a panel of sunrise, sunset and moon times for London',
      caption: 'London on the longest day, with the world shaded for that moment.',
    },
  ],
  method:
    'The sun’s position comes from the equations of the NOAA solar calculator, and the moon’s from the main terms of the lunar theory in Meeus’s Astronomical Algorithms. Both are calculated in your browser. Sunrise and sunset are good to about a minute away from the poles.',
  faq: [
    {
      question: 'What are the shades of twilight?',
      answer:
        'The sun’s depth below the horizon: down to 6° is civil twilight, still light enough to see by; 6° to 12° nautical; 12° to 18° astronomical; below that, night.',
    },
    {
      question: 'Which time zone are the times in?',
      answer:
        'The zone of a nearby city in the built-in list. Far from any, a whole number of hours from the longitude, which may differ from the local clocks.',
    },
    {
      question: 'Do mountains or buildings change sunrise?',
      answer: 'Yes, and this page does not account for them: the times are for a flat, clear horizon.',
    },
    {
      question: 'Is my location sent anywhere?',
      answer: 'No. The calculation is in your browser. The street map is loaded for the area you look at.',
    },
  ],
};
