---

title: What PMTiles is, and why this project uses it
description: PMTiles keeps millions of map tiles in one file that a browser can read piece by piece from ordinary file storage, with no tile server.
published: 2026-11-30
---

Web maps are cut into tiles: small squares of data, more of them at each zoom level. A browser asks for just the tiles it needs.

Traditionally that takes either a server that answers tile requests or millions of separate files. [PMTiles](https://docs.protomaps.com/pmtiles/) replaces both with a single file.

## How it works

The file starts with a header and a directory that says where each tile sits. Larger archives have further directories that are loaded only when needed.

To read a tile, the browser:

1. reads the start of the file, once,
2. looks up the tile in the directory,
3. asks for exactly those bytes with an HTTP range request.

Any storage that supports range requests will do. There is no tile server to run, patch or scale.

Tiles are numbered along a Hilbert curve, which keeps neighbors on the map close together in the file. Identical tiles, such as open ocean, can be stored once, and each tile can be compressed separately.

## Not only pictures and map features

A tile can hold any bytes. This project's routing graph is a PMTiles file in which each tile is a compact binary list of roads. The browser fetches the roads around a [shortest path search](/blog/dijkstras-algorithm/) as it goes. See [how travel time areas are calculated](/blog/how-isochrones-are-so-fast/).

## How it is used here

- The routing engine reads a US road graph of about 2.4 GB. The route planning demos that use it are still being built.
- A US places archive of about 540 MB is planned for the places explorer.
- The street basemap is not one of these files. It comes from [OpenFreeMap](https://openfreemap.org).

The files sit in Cloudflare R2 object storage.

## Things to get right

- **Allow the site's origin.** If the file is on another domain, the storage needs a cross-origin (CORS) rule that allows range requests.
- **Never overwrite a published file.** Give each build a new name. Then the file can be cached for a long time, and a reader never gets directory entries from one version and bytes from another.
- **Match the reader to the data.** With your own tile contents, put a version number inside each tile and refuse versions you do not understand.

## When it is not the right tool

If your data changes every few seconds, rebuilding a file is awkward. If you need to search it by attribute, such as every café with a certain name, you want a database. PMTiles is for data that is read by location and rebuilt occasionally.
