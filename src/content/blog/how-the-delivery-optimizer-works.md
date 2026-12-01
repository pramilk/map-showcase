---

title: How the delivery route optimizer works
description: Ordering stops with priorities and time windows in the browser, with road travel times, a cost for each order and simulated annealing, shown step by step.
published: 2026-11-30
group: tools
---

A driver has a list of deliveries. In what order should they be driven? The [delivery route optimizer](/delivery-route-optimizer/) answers that in your browser, with rules such as “this one is urgent” or “be there before 10”. This article explains how.

## Why it is hard

With 5 stops there are 120 possible orders, and a computer can try them all. With 10 there are 3.6 million. With 50 there are more orders than atoms in the Earth, by a very wide margin. This is the **travelling salesman problem**: no known method finds the best order quickly for every case. In practice we look for a very good order instead.

## The four steps

![Four panels: places on a map, a table of travel times between them, the places joined in a chosen order, and the same order drawn along streets](/blog-media/delivery-steps.svg)

1. **Places.** The start and the stops. Each is moved to the nearest drivable road, at most 500 m away.
2. **Road times.** How long it takes to drive from every place to every other.
3. **Order.** Which order to visit the stops in.
4. **Roads.** The streets to follow, drawn on the map.

## Step 2: the table of road times

Straight-line distance misleads: a river or a motorway can make a near neighbour a long drive. So the planner times real drives and writes them in a table, with a row for each place you leave and a column for each place you reach. The table is not symmetrical, because one-way streets make A to B differ from B to A.

Each row is one run of [Dijkstra’s algorithm](/blog/dijkstras-algorithm/): it spreads out from one place until it has reached all the others. One search per place, not one per pair, so 50 stops need 51 searches rather than 2,550.

The roads come from OpenStreetMap, cut into tiles inside one [PMTiles file](/blog/what-is-pmtiles/). Your browser downloads only the tiles the searches reach. Times use speed limits, plus delays for turns and signals, and respect banned turns. [The distance tool article](/blog/how-the-distance-tool-works/) shows how a tile is encoded.

This is the slow step. Measured on a desktop computer with the road data already on its disk, so without downloading:

| Area around a city centre | Stops | All searches |
| ------------------------- | ----- | ------------ |
| 8 km, Houston             | 30    | 4 s          |
| 8 km, Los Angeles         | 50    | 9 s          |
| 25 km, Houston            | 50    | 24 s         |

On the live site, with downloading, the 8-stop example was planned in 3 to 6 seconds and 30 stops across Seattle in about 7 seconds. The example reads about 8 MB of road data, which matters on a mobile connection.

Times found are remembered, so adding a stop later only searches for what is new, and changing a rule searches nothing.

## Step 3: what makes an order good

To compare two orders, each gets a single number, its **cost**, in seconds. Lower is better. The planner drives the order on paper, keeping a clock: drive, wait if early, spend the minutes at the stop, drive on. Then it adds:

| Part                     | Cost added                                                |
| ------------------------ | --------------------------------------------------------- |
| Time the whole run takes | 1 per second                                              |
| Driving                  | 0.1 per second more, so it prefers waiting over circling  |
| Priority stops           | 0.5 × how long after leaving they are reached, on average |
| Late arrivals            | 36,000 for each late stop, and 50 per second late         |
| Broken ordering rules    | 10,000,000 each                                           |

The sizes set what matters most. Rules about order come first, then being on time, then saving time.

**Priority** therefore means “earlier if practical”: a minute of extra time is accepted to reach priority stops two minutes sooner, and no more. To force a stop to the front, use “Among the first”.

A stop told to be “always number 3” is not scored at all: it is simply put third, and the other stops are ordered around it.

## Searching: small changes

Start from a reasonable order, such as “always drive to the nearest stop not yet visited”. Then change it a little and see whether the cost drops. There are three kinds of change:

![A row of lettered stops, and the same row after moving a short run, after reversing a stretch and after swapping two stops](/blog-media/delivery-changes.svg)

Taking only changes that help soon gets stuck: every single change makes things worse, yet a much better order exists two or three changes away.

## Simulated annealing

The way out is to accept a worse order now and then. The idea comes from cooling metal, where atoms that can still move find a better arrangement before they freeze.

- A better order is always kept.
- A worse one is kept with probability e<sup>−extra cost ÷ temperature</sup>.
- The **temperature** starts high, so almost anything is accepted, and falls a little after every change, until only improvements are.

Watch it untangle 18 stops. This runs the same search code as the planner, on straight-line distances:

<order-animation></order-animation>

The planner tries 800 × (number of stops)² changes, between 20,000 and 1.5 million, and keeps the best order it saw. Last, it tries every possible small change to that order until none helps.

The random numbers come from a fixed seed, so the same run always gives the same answer.

## Step 4: drawing it

Each leg of the chosen order is routed with [A*](/blog/a-star-and-other-routing-algorithms/) and drawn on the map. All of steps 2 to 4 run in a **Web Worker**, a second thread, so the page stays responsive and you can cancel.

## What your rules cost

After the route is shown, the planner solves the run again without its priorities, and again without any rules. The differences tell you what priority adds in time and how much earlier it gets those stops served, and what all your rules add together.

## How good is it?

- On small problems (7 stops with every kind of rule) it matches an exhaustive search of all orders in our tests.
- On larger problems nobody knows the best order without far more work, so there is no such check. Treat the result as very good, not proven best.
- Ordering 20 stops takes about 0.3 s and 50 stops about 2.6 s on a desktop computer. A phone is slower.

## Limits

- One driver, one vehicle, no load or capacity.
- No live traffic or ferries.
- Stops must be within 150 km (93 miles) of the start in a straight line. That is not the drive: a stop across a bay can be 25 km away and 100 km by road, and the search looks wider when the way round leaves the usual area.
- Street addresses are looked up by the US Census geocoder, through this site, which keeps no record of them.
- A stop with no road to it and back is left off the route and named.

## The code

The source is open:

- [The search for a visiting order (simulated annealing)](https://github.com/pramilk/map-showcase/blob/main/src/shared/optimize/annealOrder.ts)
- [What an order costs](https://github.com/pramilk/map-showcase/blob/main/src/features/delivery/domain/routeCost.ts)
- [Walking a route against the clock](https://github.com/pramilk/map-showcase/blob/main/src/features/delivery/domain/walkRoute.ts)
- [The travel times between every pair of places](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/TravelMatrixBuilder.ts)
