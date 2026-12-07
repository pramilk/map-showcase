---

title: How the transit reach map works
description: How a browser can map everywhere buses and trains get you in Seattle, and redraw it as you drag the start, from published timetables and a walk along the streets.
published: 2026-12-02
group: routing
---

The [transit reach map](/transit-reach-map/) colours the Seattle area by how long it takes to get somewhere by bus, light rail, streetcar and water taxi, walking at both ends. Drag the pin and the map follows. It also lists the ways from A to B. There is no routing server: the timetable and the search are in your browser.

![Hexagons over Seattle, Mercer Island and Bellevue shaded from dark green near Pike Place Market to pale green an hour away, stopping at the shores of Lake Washington](/howto/transit.webp)

## The timetables

Transit agencies publish their timetables as [GTFS](https://gtfs.org/), a zip of CSV files: stops, routes, trips, the time each trip calls at each stop, and the calendar of the days each trip runs. The map uses two feeds, from the agencies themselves:

| Feed               | What it has                                                     | Stop times on a weekday |
| ------------------ | --------------------------------------------------------------- | ----------------------- |
| King County Metro  | Metro buses, RapidRide, the Seattle streetcars, the water taxis | about 449,000           |
| Sound Transit rail | Link light rail (1, 2 and T Lines) and Sounder                  | about 15,000            |

A timetable changes with the day: weekdays, Saturdays and Sundays run differently, and holidays run a Sunday or Saturday service. A build script picks, for each kind of day, the first date in the next eight weeks that runs the services most such dates run, so a holiday is never the example.

## A file the browser can read straight away

A trip is a list of stops and times, and most trips on a route call at the same stops in the same order. So the stops of each distinct sequence (a "pattern") are stored once, and a trip is its pattern, its first departure, and the minutes after it at each stop, as 16-bit numbers. The file is a short JSON header and then typed arrays, so the browser views the bytes without parsing them:

| One weekday, gzipped        |         |
| --------------------------- | ------- |
| Trips                       | 13,664  |
| Patterns                    | 426     |
| Stop times                  | 464,713 |
| Timetable, with line shapes | 0.59 MB |

The paths the vehicles take, from the feeds' `shapes.txt`, are kept too, with points dropped where a line runs straight (to within 3 m), and the point at which each stop stands. That is what draws a ride along the track rather than straight between stations.

## Scanning every departure once

The search is the Connection Scan Algorithm, by Dibbelt, Pajor, Strasser and Wagner (2013). Every hop of every trip, from one stop to the next, is a "connection". Sorted by the time it leaves, the day is a list of about 464,000 of them, built once when the timetable arrives.

To find how early you can be at every stop, start with the stops you can walk to, then go down the list once:

```
for each connection, in the order it leaves:
  if you are already on its vehicle, or at its stop by the time it leaves:
    you are on that vehicle now
    if it gets to the next stop sooner than anything before:
      that is the new time for the next stop
      and for the stops a short walk from it
```

There is no priority queue and no graph to explore: one pass over arrays in order, which is what processors do fastest. A search that covers 90 minutes of the morning peak takes a few milliseconds.

Two details make the answers real:

- Changing from one vehicle to another at the same stop takes two minutes.
- A trip that runs past midnight, such as a ferry at 25:00, also counts as running at 01:00, so a search after midnight finds the last services of the evening.

## The typical time, not the lucky one

With a bus every 15 minutes, leaving a minute late can cost 14. A map from one exact minute is partly luck. So for a time you set (Leave at, Arrive by) the map shows the typical time: 15 searches, leaving every two minutes across half an hour, and each place takes the middle one. Pointing at a hexagon shows the quickest and slowest too. Transport planners measure access the same way. Now is the exception and uses the single minute it is, because the next departures are known.

## Walking along the streets

Walking is where a map like this usually goes wrong. Measured as a straight line, a stop on the waterfront "reaches" the middle of the bay, and a walk crosses a freeway that has no crossing.

So the walks follow the streets and paths of the site's routing graph, the one the [travel time map](/blog/how-isochrones-are-so-fast/) uses, at 5.1 km/h and slower uphill:

- **Around every stop, once.** When the timetables are built, a walking search runs from each of the 6,472 stops for 15 minutes. It records every hexagon it passes and how long it took, and every other stop within six minutes, for changing. That takes a little over a minute for the whole region and gives a 0.67 MB file that every day shares.
- **From your pin, live.** The browser runs the same walking search from where you put the pin, reading the street tiles around it, and does the same from B.

A hexagon that no street reaches is simply not on the map, so the colour keeps to the land. The hexagons are drawn over the roads but under the names, so places can still be read through them.

## Hexagons

The times go on a grid of hexagons about 400 m across. Each stop passes its arrival time on to the hexagons around it, plus the walk; each hexagon keeps the soonest. Hexagons, unlike squares, have all their neighbours the same distance away, so the bands have no stair steps.

The colours are one green, darkest for the quickest, in bands of 5, 10 or 15 minutes. Bands rather than a smooth blend, because a time is read off a map by its band, and transit is not smooth: you catch the bus or you don't.

Measured on the Seattle weekday:

| Search                              | Time        |
| ----------------------------------- | ----------- |
| One departure, 45 minutes           | 3 to 8 ms   |
| Typical (15 departures), 90 minutes | about 20 ms |
| Three ways from A to B              | about 6 ms  |
| One arrival time, 45 minutes        | 8 to 10 ms  |
| Typical arrivals, 90 minutes        | 40 to 50 ms |
| Three ways arriving by a time       | about 4 ms  |

That is fast enough to redraw on every step of a drag. The search runs in a Web Worker, and if the pin moves while it works, the next search takes the newest place, so the map never falls behind.

## From A to B

The same scan finds the earliest arrival at B. The way back is read from what each stop recorded: the vehicle it was reached on and where you boarded, or the stop you walked from. The next option leaves a minute after the first one does, and so on.

The earliest arrival alone makes odd choices: it will ride a bus two blocks to catch the same train a minute sooner. So in this search each boarding counts as five minutes longer, and an extra vehicle has to save more than that to be chosen. An option that leaves earlier but arrives no sooner than the next is dropped.

![A trip from Pike Place Market to the University of Washington: a short walk to Westlake, the 1 Line drawn along its track, and the steps listed beside the map](/howto/transit-trip.webp)

Pointing at a hexagon on the map plans this same trip, from the pin to the middle of the hexagon, at the departure its typical time came from, and draws it. Clicking the hexagon opens it in A to B with every step.

## Arriving by a time

"Leave at 8:00" asks for the earliest arrival. "Arrive by 9:00" asks the opposite: the latest you can leave. The scan runs backwards for it. The connections are sorted a second time, by when they arrive (once, in about 90 ms, the first time it is needed), and the list is read from the last connection that arrives by 9:00 to the first:

```
for each connection, from the latest arrival back:
  if you stay on its vehicle to a stop that gets there in time,
  or it arrives at its stop in time for what leaves from there:
    you can take it
    if it leaves its stop later than anything before:
      that is the new latest time at its stop
      and, less the walk, at the stops a short walk before it
```

Each stop ends up with the latest time you can be there and still arrive. The same two minutes to change and the same five-minute charge for each vehicle apply, the other way round. The trips offered leave as late as they can; the next option is the one that arrives a minute earlier than the last.

The map turns round too: the pin is where you need to be, and each hexagon shows how long the trip from there takes to arrive in time. The typical time samples 15 arrival times over the half hour before the one you set. Walks between stops are taken as the same both ways, which on foot they nearly are.

## The longest walk

Someone with a heavy bag or a sore knee may not walk 15 minutes to a stop; someone else would happily walk half an hour to reach the light rail. The longest walk, anywhere from 5 to 60 minutes, limits the walk to the first stop and from the last, for both the map and A to B. Walking the whole way is still shown when it is quicker than any ride.

The walk from your pin, and from both ends of a trip, is worked out along the streets as far as you ask: 60 minutes of streets around Pike Place Market take about 170 ms once the tiles are loaded, against about 25 ms for 15.

The walk from the last stop to each hexagon is harder, because those walks were worked out once, up to 15 minutes, when the timetables were built; taking them to 60 minutes would make the file about sixteen times larger. So past 15 minutes the walk goes on from hexagon to hexagon, a step of about 400 m at a time, and only over hexagons some street reaches, so it never crosses a lake. Every step takes the same time, so the hexagons can be taken in order of time without a priority queue: those reached from stops, sorted, are merged with a plain queue of those walked on to, which comes out in order by itself. With 60-minute walks, the typical 90-minute map takes about 60 to 90 ms instead of 30.

## Fares

Agencies publish their fares next to the timetable, as GTFS Fares v2: a list of fare products (an adult ORCA fare, a youth fare), and rules that say which product a ride on a given route or between given zones costs. The build reads these tables from each feed and boils them down to one small file, about 11 KB for Seattle: the adult, youth and reduced fare of each route, and for zoned services such as Sounder a price for each pair of stations.

A journey is priced from its rides. Each ride costs the fare of its route. A transfer is credited: within two hours of the first boarding you pay the highest single fare, not the sum, which is how ORCA works here. Where a fare needs a rider category the feed does not give, the price is left out and the journey says the fare is incomplete rather than guessing. The result is an estimate: it assumes an ORCA card, and leaves out day passes, monthly caps and cash surcharges.

## On a phone

On a small screen the panel becomes a sheet over the bottom of the map, with three heights. Closed, it leaves a strip showing the result (the time limit and colour key, or the times, duration and fare of the chosen trip). Half open, it shows the settings and the list of trips, and the map's middle stays clear: the map is given the sheet's height as bottom padding, so what it centres on is the part you can see. Fully open, it is for reading a trip's steps. Tapping the map closes the sheet; tapping a hexagon opens it half way.

## What it does not know

- Delays, for the map and the trips. They use the published timetable of a typical day; "Now" uses the time it is with that timetable. Live times appear only for stops, and for the vehicles of an open route or a chosen trip.
- Other agencies: Community Transit, Pierce Transit, Kitsap Transit and the state ferries are not in it yet.
- Passes, caps and cash surcharges in the fares, and whether a stop is accessible.
