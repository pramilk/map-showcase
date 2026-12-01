import type { ToolPageText } from '../shared/site/ToolPageText';

export const DELIVERY_PAGE: ToolPageText = {
  article: 'how-the-delivery-optimizer-works',
  title: 'Delivery route optimizer with priorities and time windows | MapShowcase',
  description:
    'Free multi-stop route planner for one driver: up to 50 stops, priorities, arrival windows and ordering rules. Runs in your browser, US roads.',
  quickSteps: ['Click where the driver starts', 'Click each delivery', 'Get the best order'],
  steps: [
    'Click the map to set the start, then click each delivery. You can also type a US street address, or paste a list of addresses or coordinates, one place per line.',
    'Press the flag on a stop to make it a priority. Press it again to take that back.',
    'Open a stop for more options: a position, another stop it must follow, an arrival window or the minutes spent there. Each can be cleared, one at a time or all at once.',
    'To give several stops the same options, press “Select several”, tick them and apply once.',
    'Set when the driver leaves, the usual minutes at a stop and whether to return, under Shift.',
    'Press “Find the best order”. The list and the pins are renumbered in visiting order, with arrival times.',
    'To set the order yourself, drag a stop by its dots. The planner then times your order and says how much longer it is than the best.',
    'Change anything, or drag a pin, and the plan updates. Point at the route to see a leg.',
    'Press “Share” beside the finishing time to open the run in Google Maps in order, send that link or a link to the plan, or copy the stop list.',
    'Press the bookmark on a place to keep it in this browser, or open “Saved” to keep the whole run. Add saved places to a later run from there, or pick one as you type its address.',
    'The page address opens the same run again. Names are not included.',
  ],
  figures: [
    {
      name: 'delivery-plan',
      alt: 'Eight stops in Seattle numbered in visiting order along a blue route, with the finishing time and driving time',
      caption:
        'A planned run: pins in visiting order, the finishing time, and what the priority and other rules cost. The square green pin is a priority stop.',
    },
    {
      name: 'delivery-options',
      alt: 'An open stop showing its name, priority box, position, visit-after rule and arrival window',
      caption:
        'Open a stop for its options. The bookmark saves the place, the flag makes it a priority and the dots drag it to another position.',
    },
    {
      name: 'delivery-share',
      alt: 'The Share route window with Google Maps, plan link and stop list choices',
      caption: 'Share the run as Google Maps directions in order, as a link to this plan or as text.',
    },
  ],
  method:
    'Your browser times the drive between every pair of places over OpenStreetMap roads, then searches for the visiting order with the lowest cost: the time the run takes, plus penalties for late arrivals, broken rules and priority stops served late. The search is simulated annealing. It finds very good orders but does not prove they are the best possible.',
  faq: [
    {
      question: 'How many stops can I plan?',
      answer:
        'Up to 50, all within 150 km (93 miles) of the start as the crow flies, anywhere in the US. The drive can be longer than that where roads wind round water or hills. Larger runs and farther stops take longer to time: expect from a few seconds to a minute, depending on how far apart the stops are and your connection.',
    },
    {
      question: 'Can I enter street addresses?',
      answer:
        'Yes. Start typing a street address or a place and matching suggestions appear, with your saved places first. Choosing one finds its position. If an address is not known, click the map for it.',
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
        'Planning runs in your browser. Only an address you type is sent out, through this site to Microsoft Bing Maps, to suggest and find it. The position of a pin you drop or move is sent the same way, to name its address. Saved places are matched in your browser. This site sends it pieces of road data, which shows roughly which area you are planning in. The page address holds the coordinates after the #, which is not sent to our server; names are never put in it.',
    },
  ],
};
