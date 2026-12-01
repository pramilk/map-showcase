import type { ToolPageText } from '../shared/site/ToolPageText';

export const DELIVERY_PAGE: ToolPageText = {
  article: 'how-the-delivery-optimizer-works',
  title: 'Delivery route optimizer with priorities and time windows | MapShowcase',
  description:
    'Free multi-stop route planner for one driver: up to 50 stops, priorities, arrival windows and ordering rules. Runs in your browser, US roads.',
  intro: 'Click where the driver starts, then each delivery. The planner finds the order to drive them.',
  steps: [
    'Click the map to set the start, then click each delivery. You can also type or paste coordinates, one place per line, with an optional name.',
    'Press the flag on a stop to make it a priority. Press it again to take that back.',
    'Open a stop for more options: a position, another stop it must follow, an arrival window or the minutes spent there. Each can be cleared, one at a time or all at once.',
    'To give several stops the same options, press “Select several”, tick them and apply once.',
    'Set when the driver leaves, the usual minutes at a stop and whether to return, under Shift.',
    'Press “Find the best order”. The list and the pins are renumbered in visiting order, with arrival times.',
    'Change anything, or drag a pin, and the plan updates. Point at the route to see a leg.',
    'Under the result, open the run in Google Maps in the planned order, share a link to the plan, or copy the stop list with times.',
    'Press “Save all places” to keep them, with names, in this browser and add them to a later run.',
    'The page address opens the same run again. Names are not included.',
  ],
  method:
    'Your browser times the drive between every pair of places over OpenStreetMap roads, then searches for the visiting order with the lowest cost: the time the run takes, plus penalties for late arrivals, broken rules and priority stops served late. The search is simulated annealing. It finds very good orders but does not prove they are the best possible.',
  faq: [
    {
      question: 'How many stops can I plan?',
      answer:
        'Up to 50, all within 70 km (43 miles) of the start, anywhere in the US. Larger runs take longer to time: expect from a few seconds to a minute, depending on how far apart the stops are and your connection.',
    },
    {
      question: 'Can I enter street addresses?',
      answer: 'Not yet. Click the map or enter latitude and longitude.',
    },
    {
      question: 'What does priority do?',
      answer:
        'Priority stops are served earlier when that does not cost much: the planner accepts a minute of extra time to reach them two minutes sooner. To force a stop to the front, set its position to “Among the first”.',
    },
    {
      question: 'Do arrival times allow for traffic?',
      answer: 'No. They come from speed limits and typical delays at turns and signals, so allow a margin.',
    },
    {
      question: 'Are my stops sent anywhere?',
      answer:
        'No. Planning runs in your browser. This site sends it pieces of road data, which shows roughly which area you are planning in. The page address holds the coordinates after the #, which is not sent to our server; names are never put in it.',
    },
  ],
};
