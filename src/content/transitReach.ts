import type { ToolPageText } from '../shared/site/ToolPageText';

export const TRANSIT_REACH_PAGE: ToolPageText = {
  article: 'how-the-transit-reach-map-works',
  title: 'Seattle transit map: how far can you get by bus and light rail? | MapShowcase',
  description:
    'Free transit travel time map for Seattle and King County: see everywhere you can reach by bus, Link light rail, streetcar and water taxi in 15 to 90 minutes, and the ways from A to B. Calculated in your browser.',
  quickSteps: ['Click where you start', 'Pick a day, time and limit', 'Drag the pin to compare places'],
  steps: [
    'Click the map where you start from. The map fills with hexagons coloured by how many minutes it takes to get there by transit and on foot.',
    'Choose a weekday, Saturday or Sunday, the time you leave, and a limit from 15 to 90 minutes.',
    'Drag the pin. The hexagons follow as you move it, so you can compare neighbourhoods.',
    'Point at a hexagon for its time. "Typical" is the middle of 15 departures over half an hour; "Exactly" leaves at the minute you set.',
    'Turn on Transit lines to see every route of the day in its own colour; point at one for its name.',
    'Switch to A to B, click your start and your destination, and pick one of the ways to go to see its steps and draw it on the map.',
    'Copy the page address to share the same places, day and time.',
  ],
  figures: [
    {
      name: 'transit',
      alt: 'Hexagons over Seattle, Mercer Island and Bellevue shaded from dark green near Pike Place Market to pale green an hour away, stopping at the shores of Lake Washington, beside the panel with the day, time, limit and colour key',
      caption:
        'An hour by transit from Pike Place Market on a weekday morning: darker is sooner. Link reaches Bellevue; the lake does not get coloured.',
    },
    {
      name: 'transit-trip',
      alt: 'A trip from Pike Place Market to the University of Washington: a short walk to Westlake, the 1 Line drawn along its track to the university, and the steps listed beside the map',
      caption: 'From A to B: walk to Westlake, take the 1 Line two stops, and walk on. Each option opens to its steps.',
    },
  ],
  method:
    'Your browser downloads one day of the King County Metro and Sound Transit timetables and the walks along the streets around every stop, about a megabyte, and keeps them. It walks from your pin along the streets, scans every departure of the day in time order (the Connection Scan Algorithm), which finds the earliest arrival at every stop in a few milliseconds, and adds the walk from each stop to the hexagons around it.',
  faq: [
    {
      question: 'Which services are included?',
      answer:
        'King County Metro buses, RapidRide, the Seattle streetcars and the King County water taxis, from King County Metro; and Link light rail (1, 2 and T Lines) and Sounder trains, from Sound Transit. Community Transit, Pierce Transit, Kitsap Transit and Washington State Ferries are not included yet.',
    },
    {
      question: 'Does it know about delays?',
      answer:
        'No. It uses the published timetable of a typical day, so it shows what the schedule promises. Live positions and delays are not included.',
    },
    {
      question: 'What does "typical" mean?',
      answer:
        'With a bus every 15 minutes, leaving one minute late can cost 14 minutes. So the typical time is the middle of 15 departures, every two minutes across half an hour; pointing at a hexagon shows the quickest and slowest of them too.',
    },
    {
      question: 'How is walking counted?',
      answer:
        'Along the streets and paths of OpenStreetMap, at 5.1 km/h (3.2 mph), a little slower uphill: up to 15 minutes to the first stop and from the last, and up to 6 minutes between stops to change. Changing at the same stop allows two minutes. So a stop across the water, or beyond a freeway with no crossing, is only reached the long way round.',
    },
    {
      question: 'Is my location sent anywhere?',
      answer:
        'The timetable is downloaded whole and searched in your browser. The walks from your pins use pieces of street data this site serves, which shows roughly which area you are looking at. In A to B, what you type in the boxes, and the position of each pin, go through this site to Microsoft Bing Maps to find the address; see the privacy page. The places are kept after the # in the address, which is not sent to our server.',
    },
  ],
};
