import type { ToolPageText } from '../shared/site/ToolPageText';

export const TRANSIT_REACH_PAGE: ToolPageText = {
  article: 'how-the-transit-reach-map-works',
  title: 'Seattle transit map: how far can you get by bus and light rail? | MapShowcase',
  description:
    'Free transit travel time map for Seattle and King County: see everywhere you can reach by bus, Link light rail, streetcar and water taxi in 15 to 90 minutes, and the ways from A to B. Calculated in your browser.',
  quickSteps: ['Click where you start', 'Pick when and a limit', 'Point at a hexagon for the trip there'],
  steps: [
    'Click the map where you start from. The map fills with hexagons coloured by how many minutes it takes to get there by transit and on foot.',
    'Choose when: Now, Leave at a time, or Arrive by a time. For a set time, pick the weekday, Saturday or Sunday timetable. Then choose a limit from 15 to 90 minutes.',
    'Arrive by turns the map round: the pin is where you need to be, and each hexagon shows how long the trip from there takes to arrive in time.',
    'Slide the longest walk to a stop anywhere from 5 to 60 minutes: shorter if you would rather not walk far, longer to reach a better line. It counts the walk to the first stop and from the last.',
    'Drag the pin. The hexagons follow as you move it, so you can compare neighbourhoods.',
    'Point at a hexagon for its time and the routes taken; the trip is drawn on the map. For Leave at and Arrive by the time is the typical one, the middle of 15 departures over half an hour; Now uses this minute exactly.',
    'Click a hexagon, or tap it on a phone, to open that trip in A to B with every step and the other ways to go.',
    'Turn on Transit lines to see every route of the day in its own colour; point at one for its name.',
    'In A to B, click your start and your destination, or type them, and pick one of the ways to go to see its steps and draw it on the map.',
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
    'Your browser downloads one day of the King County Metro and Sound Transit timetables and the walks along the streets around every stop, about a megabyte, and keeps them. It walks from your pin along the streets, scans every departure of the day in time order (the Connection Scan Algorithm), which finds the earliest arrival at every stop in a few milliseconds, and adds the walk from each stop to the hexagons around it. Arrive by runs the same scan backwards, from the last arrival to the first, to find the latest you can leave each stop and still be there in time.',
  faq: [
    {
      question: 'Which services are included?',
      answer:
        'King County Metro buses, RapidRide, the Seattle streetcars and the King County water taxis, from King County Metro; and Link light rail (1, 2 and T Lines) and Sounder trains, from Sound Transit. Community Transit, Pierce Transit, Kitsap Transit and Washington State Ferries are not included yet.',
    },
    {
      question: 'Does it know about delays?',
      answer:
        'The map and the trips use the published timetable of a typical day, so they show what the schedule promises. Now uses the time it is in Seattle with that timetable; it does not know about holidays or the delays of the day. Live times are shown for stops, and for the buses and trains of an open route or a chosen trip.',
    },
    {
      question: 'How does "Arrive by" work?',
      answer:
        'It runs the search backwards. Going through the connections of the day from the last one that arrives in time to the first, it finds the latest time you can leave each stop and still get there. The trips offered leave as late as they can; the earlier options arrive earlier. On the map, each hexagon shows how long the trip takes from there, so you can see where you could set off from to be on time.',
    },
    {
      question: 'What does "typical" mean?',
      answer:
        'With a bus every 15 minutes, leaving one minute late can cost 14 minutes. So for a time you set, the map shows the typical time: the middle of 15 departures, every two minutes across half an hour; pointing at a hexagon shows the quickest and slowest of them too. Now is the exception: it uses this minute, because the next bus is known.',
    },
    {
      question: 'How is walking counted?',
      answer:
        'Along the streets and paths of OpenStreetMap, at 5.1 km/h (3.2 mph) or the speed set under Settings, a little slower uphill: up to 15 minutes to the first stop and from the last unless you choose a longest walk from 5 to 60 minutes, and up to 6 minutes between stops to change. The walks from every stop were worked out up to 15 minutes, so on the map a longer last walk goes on from hexagon to hexagon, only over hexagons the streets reach. Walking the whole way is still offered when it is quicker. Changing at the same stop allows two minutes. So a stop across the water, or beyond a freeway with no crossing, is only reached the long way round.',
    },
    {
      question: 'How are fares worked out?',
      answer:
        'From the fare tables the agencies publish with their timetables (GTFS Fares v2), read again each time the timetable is rebuilt. Each way to go shows an adult fare, and under it the youth and reduced fares. A transfer within two hours is credited, so a second bus does not cost twice. It assumes you pay with an ORCA card, and it leaves out day passes, monthly caps and cash surcharges. Sounder fares depend on the stations, so they are priced from the station pair where the agency lists one. Treat them as an estimate and check the agency before you ride.',
    },
    {
      question: 'Does it work on a phone?',
      answer:
        'Yes. On a small screen the options sit in a sheet below the map. Drag the handle up for the settings and the list of trips, or down to see the whole map; the sheet always leaves a line showing the result. Tapping the map closes it so you can place a pin.',
    },
    {
      question: 'Is my location sent anywhere?',
      answer:
        'The timetable is downloaded whole and searched in your browser. The walks from your pins use pieces of street data this site serves, which shows roughly which area you are looking at. In A to B, what you type in the boxes, and the position of each pin, go through this site to Microsoft Bing Maps to find the address; see the privacy page. The places are kept after the # in the address, which is not sent to our server.',
    },
  ],
};
