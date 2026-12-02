---

title: GeoJSON, the web’s map format
description: How GeoJSON describes points, lines and areas, why longitude comes first, and the rules of RFC 7946 that files most often break.
published: 2026-11-30
group: formats
---

**GeoJSON** writes places, lines and areas as [JSON](https://www.json.org/), the text format web programs already read. It is defined by [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946), and it is what most web mapping libraries accept without conversion.

![A feature collection holds features; each has a geometry, which says what and where, and properties, which hold anything else](/blog-media/format-geojson.svg)

## A complete file

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "name": "Pike Place Market" },
      "geometry": { "type": "Point", "coordinates": [-122.3422, 47.6097] }
    }
  ]
}
```

A **feature** is one thing on the map. Its **geometry** is the shape; its **properties** are any named values you like. A **feature collection** is a list of features.

## The seven geometries

| Type                                            | Coordinates are                                               |
| ----------------------------------------------- | ------------------------------------------------------------- |
| `Point`                                         | one position, `[lon, lat]`                                    |
| `LineString`                                    | a list of at least two positions                              |
| `Polygon`                                       | a list of rings; the first is the outline, the rest are holes |
| `MultiPoint`, `MultiLineString`, `MultiPolygon` | a list of the above                                           |
| `GeometryCollection`                            | a list of geometries of any type                              |

A **ring** is a closed loop of at least four positions whose last repeats the first. Outlines should run counter-clockwise and holes clockwise.

## Longitude first

Every position is **longitude, then latitude**, like x then y on a graph. This is the opposite of how people say it, and the most common mistake in GeoJSON files. A third number, if present, is height in metres.

The numbers are always degrees on **WGS 84**, the reference system GPS uses. A file cannot choose another: older files that name a `crs` do not follow the standard.

## Rules that are often broken

- Shapes that cross longitude 180 should be split there, or most maps draw them the long way round the world.
- Six decimal places are about 10 cm. Fifteen only make the file larger.
- A feature needs both `geometry` and `properties`, even if one is `null`.
- JSON allows no comments and no trailing commas.

## Winding order

A polygon's ring has a direction. RFC 7946 asks for the outline to run **counter-clockwise** and holes **clockwise**, the "right-hand rule": walking along the outline, the inside is on your left. A program can find the direction without drawing anything, by the **shoelace formula**: sum `x₁·y₂ − x₂·y₁` over every edge and the sign of the result says which way round. Positive is counter-clockwise. The old Esri shapefile format has the opposite rule, which is why polygons exported from it sometimes arrive with every ring backwards. Most renderers do not mind, but some do: d3-geo, which works on the sphere, expects the opposite order and takes a ring that winds the wrong way to mean "everything except the polygon", so a country can fill the whole map.

## The antimeridian

Longitude wraps: 180° east is 180° west. A line from Fiji (178° E) to Samoa (−172° W) is only 10° long, but as numbers its two ends differ by 350, and a program that draws straight lines between numbers will draw a line right across the map. RFC 7946 says such shapes should be **cut** at 180° into pieces, each of which stays on one side. A check for it is simple: any step between two consecutive positions that changes longitude by more than 180° must have crossed the line, since no sensible step is that long.

## How this site checks a file

The [map file viewer](/geojson-viewer/#ex=pentagon) reads a file in two stages. First the text is parsed as JSON, with a helpful message for the usual mistakes. Then each shape is checked and the findings are listed, each with where in the file it is (`features[3].geometry`), either as an **error** (the data is wrong) or a **warning** (valid but likely unintended):

- **Out of range**: a longitude beyond ±180 or a latitude beyond ±90.
- **Too few positions**: a line with fewer than two positions, or a ring with fewer than four.
- **Not closed**: a ring whose last position does not repeat its first.
- **Winding**: an outline that is clockwise, or a hole that is counter-clockwise.
- **Extra dimensions**: more than three numbers in a position.
- **Antimeridian**: a step of more than 180° of longitude.

Two checks look at the whole file, because the commonest causes of trouble show up as one fault repeated everywhere. If most out-of-range positions have a value over 1,000, the coordinates are almost certainly **projected** (metres in Web Mercator or UTM, for example `-13617000, 6042000`) and need to be converted; the message says so and gives the `ogr2ogr` command. If _every_ out-of-range position would be valid with its two numbers exchanged, the file is `[latitude, longitude]`, and the viewer offers to swap them.

The viewer can also **repair** the two errors that can be fixed without guessing: it closes open rings and reverses rings with the wrong winding. It does not invent anything else.

### Other ways GeoJSON arrives

Not every file is one big object. The reader also accepts a single geometry or a single Feature, a bare array of features (with a note that it is not valid), **newline-delimited GeoJSON** (one feature per line, which can be streamed and is how large collections are often stored) and GeoJSON text sequences (RFC 8142, where each record starts with the ASCII record separator, character 30). A `crs` member, from the 2008 version of the format, is reported and ignored: if the file says EPSG:4326 or CRS84 that is harmless, and if it names another system the numbers need converting, which only a projection library can do.

## Strengths and limits

GeoJSON is easy to read, to write and to check. It is also wordy: every number is spelled out, so large files are slow to download and parse. It has no styling, and no way to read part of a file without reading all of it. For large data on a web map, tiles in a [PMTiles](/blog/what-is-pmtiles/) file work better.

## Try it

Open a file in the [map file viewer](/geojson-viewer/#ex=pentagon): this example is a polygon with a hole. The viewer checks the rules above and converts to and from [KML](/blog/kml-format/), [GPX](/blog/gpx-format/), [WKT](/blog/wkt-format/), [CSV](/blog/csv-with-coordinates/) and [encoded polylines](/blog/encoded-polyline-format/).

## The code

The source is open:

- [The GeoJSON reader and writer](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoJson.ts)
- [The checks](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoValidate.ts)
