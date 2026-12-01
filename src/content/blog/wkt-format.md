---

title: WKT, shapes as one line of text
description: Well-Known Text and EWKT, how databases write points, lines and polygons, and where the parentheses go.
published: 2026-11-30
group: formats
---

**WKT** (Well-Known Text) writes a shape as one short line of text. It comes from the [Open Geospatial Consortium’s Simple Features standard](https://www.ogc.org/standards/sfa/), and spatial databases such as PostGIS read and write it.

![In WKT a polygon is a list of rings, each in its own parentheses: first the outline, then any holes](/blog-media/format-wkt.svg)

## Examples

```
POINT (-122.3422 47.6097)
LINESTRING (-122.34 47.60, -122.33 47.61)
POLYGON ((0 0, 10 0, 10 8, 0 8, 0 0), (3 3, 6 3, 6 6, 3 6, 3 3))
MULTIPOINT ((10 40), (40 30))
GEOMETRYCOLLECTION (POINT (40 10), LINESTRING (10 10, 20 20))
```

## The rules

- A position is numbers separated by **spaces**; positions are separated by **commas**. This is the reverse of what many people expect.
- For geographic data, the first number is longitude (x) and the second latitude (y).
- A polygon has two layers of parentheses: one around the whole list of rings, one around each ring. A multipolygon has three.
- `EMPTY` stands for a shape with no positions.

## Which coordinate system?

Plain WKT does not say. **EWKT**, PostGIS’s extension, puts a reference system number in front:

```
SRID=4326;POINT (-122.3422 47.6097)
```

4326 is the number for WGS 84 longitude and latitude. If a file names another system, its numbers are probably metres, not degrees. The [map file viewer](/geojson-viewer/#ex=states) warns when that happens; it does not convert them.

## Strengths and limits

WKT is ideal for one shape in a database query, a log or a spreadsheet cell, including a [CSV column](/blog/csv-with-coordinates/). It carries no names or other values, so for a set of things with properties, use [GeoJSON](/blog/geojson-format/). Databases usually store the compact binary form, **WKB**.

## The code

The source is open:

- [Reading WKT](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts)
- [Writing it](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts)
