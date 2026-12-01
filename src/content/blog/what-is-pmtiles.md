---

title: What PMTiles is, and why this project uses it
description: The PMTiles file format explained, including its header, directories and Hilbert curve tile order, and how a browser reads one with no tile server.
published: 2026-11-30
group: maps
---

Web maps are cut into tiles: small squares of data, four times as many at each zoom level. A browser asks for just the tiles it needs.

<figure>
  <img src="/blog-media/xyz-tiles.webp" alt="The world divided into 1, 4 and 16 numbered tiles at the first three zoom levels" width="960" height="359" fetchpriority="high" />
  <figcaption>Tile numbering by zoom, column and row. Image: AsPJT, CC0, via <a href="https://commons.wikimedia.org/wiki/File:XYZ_Tiles.webp">Wikimedia Commons</a>.</figcaption>
</figure>

Traditionally that takes either a server that answers tile requests or millions of separate files. [PMTiles](https://docs.protomaps.com/pmtiles/) replaces both with a single file.

## The layout (version 3)

![A PMTiles file in order: header, root index, metadata, leaf indexes, tile data](/blog-media/pmtiles-layout.svg)

| Part              | Contents                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Header, 127 bytes | The text `PMTiles`, version, offsets and lengths of every other part, tile counts, compression, tile type, zoom range, bounds |
| Root directory    | The index. It must lie within the first 16,384 bytes                                                                          |
| Metadata          | A JSON description                                                                                                            |
| Leaf directories  | More index, for large archives                                                                                                |
| Tile data         | The tiles themselves                                                                                                          |

A directory is a list of entries, each with a **tile ID**, an **offset**, a **length** and a **run length**. The numbers are stored as differences from the previous entry in a variable-length encoding, then compressed, so an index of millions of tiles stays small. A run length above one means several neighboring IDs share the same bytes, which is common for open ocean. A run length of zero points to a leaf directory.

## Tile IDs follow a Hilbert curve

Instead of three numbers, each tile has one ID: all tiles of lower zooms come first, then tiles of this zoom in the order a Hilbert curve visits them.

<figure>
  <img src="/blog-media/hilbert-curve.webp" alt="A Hilbert curve folding back and forth to fill a square" width="480" height="480" loading="lazy" style="max-width: 20rem" />
  <figcaption>A Hilbert curve. Image: Geoff Richards, public domain, via <a href="https://commons.wikimedia.org/wiki/File:Hilbert_curve_3.svg">Wikimedia Commons</a>.</figcaption>
</figure>

The curve never jumps, so tiles that are close on the map are mostly close in the file. One range request can then cover several neighbors.

## Reading a tile

<step-through>
  <img src="/blog-media/pmtiles-read-1.svg" alt="Fetch the start of the file once: header and root index" />
  <img src="/blog-media/pmtiles-read-2.svg" alt="Turn zoom, column and row into a tile ID and look it up" />
  <img src="/blog-media/pmtiles-read-3.svg" alt="If the entry points to a leaf index, fetch that" />
  <img src="/blog-media/pmtiles-read-4.svg" alt="Fetch exactly the bytes of the tile" />
</step-through>

1. Fetch the first 16 KB once. That is the header and root directory.
2. Turn zoom, column and row into a tile ID.
3. Find it by binary search, fetching a leaf directory if the entry points to one.
4. Fetch exactly those bytes with an HTTP range request:

```
GET /roads.pmtiles
Range: bytes=1048576-1053695
```

Any storage that supports range requests will do. There is no tile server to run, patch or scale.

## Not only pictures and map features

A tile can hold any bytes. This project’s routing graph is a PMTiles file in which each tile is a compact binary list of roads, fetched as a [shortest path search](/blog/dijkstras-algorithm/) reaches it. The [isochrone article](/blog/how-isochrones-are-so-fast/) shows what is inside one.

## How it is used here

- Walk, Bike and Drive routes in the [distance](/distance-bearing-calculator/) and [elevation](/elevation-profile/) tools read a US road graph of about 2.4 GB.
- A US places archive of about 540 MB is planned for the places explorer.
- The street basemap is not one of these files. It comes from [OpenFreeMap](https://openfreemap.org).

The files sit in Cloudflare R2 object storage.

## Things to get right

- **Allow the site’s origin.** If the file is on another domain, the storage needs a cross-origin (CORS) rule that allows range requests.
- **Never overwrite a published file.** Give each build a new name. Then the file can be cached for a long time, and a reader never gets directory entries from one version and bytes from another.
- **Match the reader to the data.** With your own tile contents, put a version number inside each tile and refuse versions you do not understand.

## When it is not the right tool

If your data changes every few seconds, rebuilding a file is awkward. If you need to search it by attribute, such as every café with a certain name, you want a database. PMTiles is for data that is read by location and rebuilt occasionally.

## The code

The source is open:

- [How this site reads road tiles from an archive](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/PmtilesTileProvider.ts)
- [Serving pieces of the file](https://github.com/pramilk/map-showcase/blob/main/src/worker/serveArchive.ts)
