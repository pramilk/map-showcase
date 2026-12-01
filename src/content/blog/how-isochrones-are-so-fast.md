---

title: How travel time areas can be calculated in the browser
description: An isochrone shows how far you can get in a set time. This is how a browser can draw one over a road network of the whole US without a routing server.
published: 2026-11-30
group: routing
---

An isochrone is the area you can reach from a point within a set time, such as everywhere within 15 minutes on foot. The usual way to draw one is to ask a routing server. The [travel time areas tool](/travel-time-areas/) does the work in your browser instead.

The engine began in Topaz, an earlier project by the same author.

## Prepare the roads once

The slow work happens ahead of time. A script reads OpenStreetMap roads and elevation data and writes them as a graph: points where roads meet or bend, and directed edges between them with a length, a speed and the access each travel mode has.

The graph is cut into map tiles at zoom level 12, and all of them are stored in one [PMTiles](/blog/what-is-pmtiles/) file. For the whole US that is:

|                        |                   |
| ---------------------- | ----------------- |
| Tiles                  | 147,897           |
| Road nodes             | about 100 million |
| Directed edges         | about 249 million |
| File size              | 2.4 GB            |
| Median compressed tile | 5 KB              |

## What is inside a tile

Each tile is one block of little-endian binary, compressed with gzip. A 48-byte header gives the format version, the counts and the tile’s position. Then come arrays, each padded to four bytes:

| Section                 | Per item                                                                  |
| ----------------------- | ------------------------------------------------------------------------- |
| Node coordinates        | difference from the previous node, as 32-bit integers of 1e-7 degrees     |
| First edge of each node | where its outgoing edges start                                            |
| Node flags              | traffic signal, stop sign, number of roads meeting                        |
| Edge target             | offset to the target node, or an entry in a table of nodes in other tiles |
| Edge length             | metres, 16 bits                                                           |
| Access                  | one bit each for walking, cycling and driving                             |
| Speeds and hill factors | one byte each                                                             |
| Bearings                | direction at each end, in 256ths of a turn, for turn costs                |
| Turn restrictions       | the arriving and leaving edges of each banned turn                        |
| Places                  | shops and services near each node, with their names                       |

The pipeline that makes it:

```
OpenStreetMap roads + terrain tiles + places
        -> split ways into edges at junctions and tile borders
        -> drop tiny disconnected pieces
        -> sort nodes into zoom 12 tiles
        -> encode and gzip each tile
        -> one PMTiles file
```

## Download only what the search touches

Nobody downloads 2.4 GB. The search starts in one tile. When it reaches a road that continues into a neighboring tile, it asks for that tile, using an HTTP range request for just those bytes. A short walk needs only a handful of tiles.

## Make tiles cheap to read

Inside a tile, each property is a plain array of numbers: all the lengths together, all the speeds together, and so on. The browser views the downloaded bytes as typed arrays directly, so there is almost nothing to parse and no object is created per road.

## Why Dijkstra and not A*

An isochrone has no destination. It asks for everything within a limit, and [Dijkstra](/blog/dijkstras-algorithm/) reaches places strictly in order of travel time, so it can stop as soon as the next one is over the limit, with an exact time for every road inside. [A* and friends](/blog/a-star-and-other-routing-algorithms/) need somewhere to aim.

<search-animation algorithm="dijkstra"></search-animation>

## Search outwards until the time is used up

The search is [Dijkstra's algorithm](/blog/dijkstras-algorithm/). It always continues from the point that can be reached soonest, and it stops when that time passes your limit. The time for each road is its length divided by its speed, with adjustments:

- hills slow walking and cycling,
- signals, stop signs and turns add seconds for cars and bikes,
- banned turns are skipped.

This runs in a Web Worker, so the page stays responsive. Walking, cycling and driving are worked out one after another, sharing the road tiles already downloaded, and each appears as soon as it is ready.

## Turn roads into a shape

The search produces roads and arrival times, not an area. To get a shape:

<step-through>
  <img src="/blog-media/isochrone-shape-1.svg" alt="The search gives roads, with the minutes taken to reach them" />
  <img src="/blog-media/isochrone-shape-2.svg" alt="A grid is laid over the roads, and each cell keeps its arrival time" />
  <img src="/blog-media/isochrone-shape-3.svg" alt="Times spread into neighbouring cells" />
  <img src="/blog-media/isochrone-shape-4.svg" alt="The outline of the cells within 10 minutes is the area" />
</step-through>

1. Lay a grid over the reached roads, with cells of 40 m for walking, 80 m for cycling and 120 m for driving.
2. Write each road's arrival time into the cells it passes through.
3. Let the times spread two cells outwards at walking pace, to cover the ground between roads.
4. Trace the outline of all cells under the limit, using the marching squares method from the d3-contour library.

Coarser cells for larger areas keep the grid, and the time to trace it, roughly the same size.

**Marching squares** looks at each little square of four neighbouring cells, notes which are inside the limit, and draws the matching piece of border. The pieces join into outlines.

## How long it takes

Measured on a desktop computer with the road data already on its disk, so without downloading: walking and cycling areas take under half a second, and a 30 minute drive 1.2 to 1.7 seconds. Downloading is the larger part: 5 to 8 MB of road data for walking and cycling, and about 20 MB for a 30 minute drive.

## What it does not do

- There is no live traffic, so times are estimates.
- The graph has no ferries.
- Turn restrictions are handled approximately.
- Very long travel times mean many tiles and a long wait, so the time limit is kept short.

## The code

The source is open:

- [The calculation for one place and time](https://github.com/pramilk/map-showcase/blob/main/src/features/reach/services/ReachCalculator.ts)
- [The grid of times](https://github.com/pramilk/map-showcase/blob/main/src/features/reach/domain/TimeGrid.ts)
- [Tracing the outline](https://github.com/pramilk/map-showcase/blob/main/src/features/reach/domain/outlineArea.ts)
- [The search](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/OneToManySearch.ts)
