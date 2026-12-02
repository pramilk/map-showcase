---

title: WKT, shapes as one line of text
description: Well-Known Text and EWKT, how databases write points, lines and polygons, the grammar and its dimension tags, how this site parses it by recursive descent, and what happens to SRIDs and measures.
published: 2026-11-30
group: formats
---

**WKT** (Well-Known Text) writes a shape as one short line of text. It comes from the [Open Geospatial Consortium’s Simple Features standard](https://www.ogc.org/standards/sfa/), and spatial databases such as PostGIS, SQL Server, Oracle and SQLite's SpatiaLite read and write it. It was designed to be typed into a query and read by a person, which is why it is so plain.

![In WKT a polygon is a list of rings, each in its own parentheses: first the outline, then any holes](/blog-media/format-wkt.svg)

## Examples

```
POINT (-122.3422 47.6097)
LINESTRING (-122.34 47.60, -122.33 47.61)
POLYGON ((0 0, 10 0, 10 8, 0 8, 0 0), (3 3, 6 3, 6 6, 3 6, 3 3))
MULTIPOINT ((10 40), (40 30))
GEOMETRYCOLLECTION (POINT (40 10), LINESTRING (10 10, 20 20))
```

## The grammar

The whole language fits in a few lines. In the notation of the standard:

```
geometry     = TYPE [ dimension ] ( EMPTY | body )
dimension    = Z | M | ZM
body for POINT                         = ( position )
body for LINESTRING, MULTIPOINT        = ( position, position, ... )
body for POLYGON, MULTILINESTRING      = ( ( position, ... ), ( position, ... ), ... )
body for MULTIPOLYGON                  = ( ( ( position, ... ), ... ), ... )
body for GEOMETRYCOLLECTION            = ( geometry, geometry, ... )
position     = number number [ number [ number ] ]
```

A few rules follow from it:

- A position is numbers separated by **spaces**; positions are separated by **commas**. This is the reverse of what many people expect, and the usual mistake when WKT is typed by hand.
- For geographic data, the first number is longitude (x) and the second is latitude (y). That is the opposite of the order most people say coordinates in.
- The depth of parentheses tells the shape: one level for a line, two for a polygon (the list of rings, and each ring), three for a multipolygon.
- A polygon ring is **closed**: its first and last positions are the same. The first ring is the outline and any others are holes.
- Keywords are case-insensitive. Numbers may be written with a sign, a decimal point and an exponent (`1.5e3`).
- `EMPTY` stands for a shape with no positions, such as `POINT EMPTY`.

### Dimension tags

A third number can be an altitude (**Z**) or a **measure** (**M**), a value attached to each position such as the distance along a road or a time. The tag says which: `POINT Z (1 2 3)` has an altitude, `POINT M (1 2 3)` a measure and `POINT ZM (1 2 3 4)` both. Many files drop the tag and write `POINT (1 2 3)`; the usual reading is that three untagged numbers are x, y and z, and four are x, y, z and m. Mixing two- and three-number positions in one shape is not allowed.

## Which coordinate system?

Plain WKT does not say. **EWKT**, PostGIS’s extension, puts a spatial reference number (an **SRID**, from the EPSG registry) in front:

```
SRID=4326;POINT (-122.3422 47.6097)
```

4326 is the number for WGS 84 longitude and latitude. If a file names another system, its numbers are probably metres, not degrees: SRID 3857 (Web Mercator) puts Seattle at about `-13,617,000 6,042,000`. The [map file viewer](/geojson-viewer/#ex=states) warns when that happens. It does not convert them: converting needs the full definition of each system, and that is what a projection library or a database function is for.

## How this site reads WKT

The reader is a small **recursive descent parser**, written by hand, because the grammar is a handful of rules and because a parser you own can say exactly where the text went wrong. Each rule of the grammar is a method; the parentheses are consumed by a general `list` helper that reads "(", one item, any number of ", item", and ")". A line is a list of positions, a polygon a list of lines, a multipolygon a list of polygons, so the same twenty lines handle every depth.

It is careful in the places where real files are untidy:

- a keyword and its tag may be glued or spaced (`POINTZ (1 2 3)` and `POINT Z (1 2 3)`);
- several geometries may be pasted one after another, separated by line breaks, semicolons or commas, and each becomes one feature;
- a number is matched by one regular expression that allows a sign, a decimal point on either side, and an exponent, and cuts nothing off;
- a position has two to four numbers; more is an error, and so is a missing comma or bracket.

When the text is wrong the error names the line and column and shows the next few characters, for example `Expected "(" at line 2, column 14, but found "10 30)"`, instead of a bare "invalid WKT". The input is never evaluated, only read, so a pasted file cannot do anything but be a shape.

### What is kept, and what is warned about

The result is converted to GeoJSON, because that is what the site uses inside. **Z** becomes the third number of a GeoJSON position, an altitude. **M** has no place in GeoJSON, so it is dropped and a warning says so. A non-4326 SRID is kept as a warning (the coordinates are drawn as if they were degrees, and the warning says to reproject them), and several different SRIDs are listed together.

## How it is written

Going the other way, the writer chooses `Z` only if **every** position of the shape has an altitude, as WKT cannot mix. Each GeoJSON type has a body, written with the same helpers that read it in reverse; an empty geometry collection is `EMPTY`. Numbers are written with JavaScript's shortest exact form (`-122.3422`, not `-122.342200`), so reading the file back gives exactly the same numbers.

## Strengths and limits

WKT is ideal for one shape in a database query, a log or a spreadsheet cell, including a [CSV column](/blog/csv-with-coordinates/). It carries no names or other values, so for a set of things with properties, use [GeoJSON](/blog/geojson-format/). It is also bulky for large shapes: every number is written as digits and a space. Databases therefore usually store the compact binary form, **WKB** (Well-Known Binary): a byte for the byte order, four bytes for the type, then the numbers as raw 8-byte floats. EWKB adds the SRID flag.

## The code

The source is open:

- [Reading WKT](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts), with [its tests](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.test.ts)
- [Writing it](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts)
