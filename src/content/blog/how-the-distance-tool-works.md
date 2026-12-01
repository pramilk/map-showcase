---

title: How the distance and bearing tool works
description: The maths, the routing algorithm, the road data and its binary encoding, and what is kept in the page address.
published: 2026-11-30
group: tools
---

The [distance and bearing calculator](/distance-bearing-calculator/) measures between points in two ways: straight over the globe, or along roads and paths.

A **bearing** is a direction given as an angle clockwise from north: east is 90°, south 180°.

## Straight lines

The Earth is slightly flattened, so the tool measures on the WGS 84 ellipsoid using **Vincenty’s formulae**, which iterate until the answer settles to well under a millimetre. The iteration fails for points nearly opposite each other, and a spherical formula is used there instead.

The line on the map is a great circle, drawn as 64 pieces per leg. A [Web Mercator map](/blog/map-projections/) makes it look curved. The bearing shown is the compass direction at the start of each leg; along a great circle it changes as you go.

A **great circle** is the line a stretched string would follow over a globe. On a flat map it usually bends toward a pole:

![The path from Seattle to London: the great circle curves north, a line straight on the map runs lower and is longer on the ground](/blog-media/distance-great-circle.svg)

## Going the other way

“Go a distance on a bearing” answers the reverse question: starting here, heading this way for this far, where do you end up? It uses Vincenty’s **direct** formula on the same ellipsoid, and adds the answer as a point.

## Walk, Bike and Drive

Routes are found in your browser by [A*](/blog/a-star-and-other-routing-algorithms/), searching from each point toward the next. Only the search is different from [Dijkstra](/blog/dijkstras-algorithm/): the route is the same.

The roads form a **graph**: points (nodes) joined by one-way pieces of road (edges), each with a cost in seconds. Press play to see A* head for its goal on a small grid:

<search-animation algorithm="astar"></search-animation>

| Mode  | Cost of a road                                             | Speed bound used by A* | Longest leg |
| ----- | ---------------------------------------------------------- | ---------------------- | ----------- |
| Walk  | length / 5.1 km/h, times a hill factor                     | 6.1 km/h               | 40 km       |
| Bike  | length / road speed, times hills, plus turns and signals   | 40 km/h                | 80 km       |
| Drive | length / speed limit, plus turns, signals and banned turns | 140 km/h               | 150 km      |

Each leg is remembered, so dragging one point only recalculates the legs touching it.

## The road data

Roads come from OpenStreetMap, with hill factors from terrain tiles. They are prepared once into a [PMTiles](/blog/what-is-pmtiles/) file of about 2.4 GB for the whole US, cut into zoom 12 tiles. Your browser downloads only the tiles a search reaches.

## How a tile is encoded

The full layout is in [how the road data is stored](/blog/how-routing-data-is-stored/). In short:

A tile is a gzip-compressed block of little-endian binary: a 48-byte header, then one array per property.

![A road tile: a header, then arrays for node positions, first edges, edge targets, lengths, one-byte properties and turn restrictions](/blog-media/distance-tile-layout.svg)

- Node positions are stored as differences from the previous node, in units of 1e-7 degrees. Small differences compress well.
- Each node records where its outgoing edges begin, so the edges of node _i_ are a simple range.
- An edge’s target is an offset to another node in the tile. A target in a neighbouring tile is looked up in a small table.
- Length is 16 bits; speeds, hill factors, access bits and bearings are one byte each.

The browser reads these directly as typed arrays, without building an object per road.

## Making it quick

Searching takes a fraction of a second; downloading is the slow part, a few hundred milliseconds per request. So tiles along the straight line, and around the edge of the search, are requested ahead and in parallel, and pieces are cached close to visitors. The search runs in a Web Worker, so the page stays responsive.

## What is in the page address

Everything after `#`: the points (`p=`), the mode, the map style and the camera (`map=zoom/lat/lon`). Copy it to share exactly what you see. Browsers do not send that part to the server.

## Limits

There is no live traffic, no ferries, and times are estimates. Turn restrictions are handled approximately.

## The code

The source is open:

- [Vincenty’s formulae and great circles](https://github.com/pramilk/map-showcase/blob/main/src/shared/geo/geodesy.ts)
- [The A* search](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/RoutePlanner.ts)
- [Finding the road nearest a point](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/snapToRoad.ts)
- [Reading a road tile](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/parseGraphTile.ts)
