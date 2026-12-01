---

title: How the road data for routing is stored in PMTiles
description: From OpenStreetMap to a 2.4 GB file of binary road tiles that a browser reads piece by piece, with the byte layout and measured sizes.
published: 2026-11-30
group: routing
---

Every route on this site is worked out in your browser. There is no routing server, so the browser needs the roads themselves: for the whole United States, but only the part a search touches.

The answer is one file of about 2.4 GB in the [PMTiles](/blog/what-is-pmtiles/) format, holding the roads as small binary squares that can be fetched one at a time.

<step-through>
  <img src="/blog-media/routing-store-1.svg" alt="Start from OpenStreetMap roads and paths with their tags" />
  <img src="/blog-media/routing-store-2.svg" alt="Turn them into a graph of nodes and directed edges" />
  <img src="/blog-media/routing-store-3.svg" alt="Cut the graph into zoom 12 tiles of binary arrays" />
  <img src="/blog-media/routing-store-4.svg" alt="Pack all the compressed tiles and an index into one PMTiles file" />
</step-through>

## From a map to a graph

A route search works on a **graph**: **nodes** (points where there is a choice, or a bend) joined by **edges** (a piece of road travelled in one direction). The build program reads an OpenStreetMap extract and:

- makes a separate edge for each direction, so one-way streets are simply edges with no partner;
- splits curved roads into straight pieces so a drawn route follows the bend;
- records who may use each edge (walk, bike, car), the car and bike speeds, and how much a hill slows walking or cycling, using heights from terrain tiles;
- notes traffic signals, stop signs and banned turns;
- removes small islands of road that connect to nothing, for each way of travelling.

## Why tiles

The graph is cut into [web map tiles](/blog/map-projections/) at zoom 12, squares a few miles across in the US. A search starts in the tile holding your first point and asks for neighbours as it reaches them. There are **147,897** tiles, and a short trip reads a handful.

## Inside a tile

A tile is not JSON and has no objects. It is a header followed by plain arrays of numbers, one array per property, which the browser can use where they lie.

The header is 48 bytes: the format version, the counts of nodes, edges and other rows, the tile’s column and row, and the position of its corner. Then:

| Per node               | Bytes | Meaning                                                                  |
| ---------------------- | ----- | ------------------------------------------------------------------------ |
| longitude and latitude | 4 + 4 | difference from the previous node, in units of 10⁻⁷ degrees (about 1 cm) |
| first edge             | 4     | where this node’s edges start in the edge arrays                         |
| flags                  | 1     | signal, stop sign, mere bend, number of roads                            |

| Per edge                      | Bytes  | Meaning                                            |
| ----------------------------- | ------ | -------------------------------------------------- |
| target                        | 4      | the node it leads to, as an offset from this one   |
| length                        | 2      | metres                                             |
| access, car speed, bike speed | 1 each | who may use it, and how fast                       |
| bike and walk hill factors    | 1 each | time multiplier, 64 meaning flat                   |
| bearing at start and end      | 1 each | direction in 256ths of a turn, for turn costs      |
| flags                         | 1      | motorway, turn restriction, target in another tile |

After these come two small tables: targets that lie **in a neighbouring tile**, and **banned turns** (from this edge, you may not continue onto that one).

## Finding a node’s roads

The edges of all nodes sit one after another, grouped by node. Each node only stores where its group begins, so the group ends where the next one starts. This layout is called **compressed sparse row**.

![Each node says where its edges start in the edge array; they run up to the next node’s start](/blog-media/routing-csr.svg)

## Keeping it small

![Of one 3.1 MB tile, edges take about 2.1 MB and nodes 0.7 MB](/blog-media/routing-bytes.svg)

- **Differences, not positions.** Nodes are ordered so that neighbours in the file are neighbours on the ground (Morton order). Their coordinate differences are then small numbers, which compress well.
- **One byte where one byte will do.** Speeds, hill factors and bearings are rounded to 256 values.
- **Gzip.** Each tile is compressed on its own. The densest tile measured, in downtown Seattle, has 52,104 nodes and 147,427 edges: 3.1 MB unpacked, about 1.3 MB compressed. It also carries some places data that routing does not read.

## The file around the tiles

PMTiles adds a 127-byte header and an index of where each tile’s bytes lie, itself compressed: for this file, about 318 KB of index for 2.4 GB of tiles. Reading a tile takes the part of the index that covers it, then one [range request](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Range_requests) for exactly its bytes. The file sits in Cloudflare R2 and is served in cached pieces.

## Reading it in the browser

The tile is decompressed and each section becomes a **typed array** view onto the same memory: no copying, no object per road. Only the coordinates are rebuilt, by adding up the differences. A **version number** in every tile must match the reader’s; a wrong version is refused, because misaligned arrays would give routes that look plausible and are nonsense.

## Limits

- The file is rebuilt from OpenStreetMap from time to time, not continuously. A new build gets a new file name.
- There is no live traffic, and no ferries.
- Dense city tiles are large: a delivery plan downloads 8 to 11 MB.

The reader is [parseGraphTile.ts](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/parseGraphTile.ts); the search that uses it is described in [Dijkstra’s algorithm](/blog/dijkstras-algorithm/) and [A*](/blog/a-star-and-other-routing-algorithms/).
