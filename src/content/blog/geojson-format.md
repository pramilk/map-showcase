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

## Strengths and limits

GeoJSON is easy to read, to write and to check. It is also wordy: every number is spelled out, so large files are slow to download and parse. It has no styling, and no way to read part of a file without reading all of it. For large data on a web map, tiles in a [PMTiles](/blog/what-is-pmtiles/) file work better.

## Try it

Open a file in the [map file viewer](/geojson-viewer/#ex=pentagon): this example is a polygon with a hole. The viewer checks the rules above and converts to and from [KML](/blog/kml-format/), [GPX](/blog/gpx-format/), [WKT](/blog/wkt-format/), [CSV](/blog/csv-with-coordinates/) and [encoded polylines](/blog/encoded-polyline-format/).

## The code

The source is open:

- [The GeoJSON reader and writer](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoJson.ts)
- [The checks](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoValidate.ts)
