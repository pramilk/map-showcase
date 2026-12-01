---

title: Maps from spreadsheets, CSV with coordinates
description: How to lay out a CSV so that it maps correctly, which column names are recognised, and the traps of commas, decimals and rounding.
published: 2026-11-30
group: formats
---

A **CSV** file is a table written as text: one row per line, values separated by commas. It is how most lists of places arrive, exported from a spreadsheet. [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) describes the format, but there is **no standard for where the coordinates go**.

![Each row of a CSV with latitude and longitude columns becomes a point on the map, and the other columns become its properties](/blog-media/format-csv.svg)

## A layout that works everywhere

```
name,lat,lon,visitors
Market,47.6097,-122.3422,900
"Museum, art",47.6073,-122.3381,400
```

- The first row names the columns.
- Coordinates are decimal degrees in two separate columns.
- A value containing a comma or a quote goes in double quotes, with quotes inside doubled.

## What the map file viewer recognises

Names are compared ignoring case, spaces and punctuation. Latitude may be called `lat`, `latitude` or `y`, among others; longitude `lon`, `lng`, `long`, `longitude` or `x`. For lines and areas, use one column named `wkt`, `geometry` or `geom` holding [WKT](/blog/wkt-format/). Every other column becomes a property, with plain numbers read as numbers.

Files separated by semicolons are recognised too, with decimal commas such as `47,6097`, which spreadsheets in many countries produce.

## Traps

- **Degrees, minutes and seconds** such as `47°36'35"N` are not read here. Convert them to decimal degrees.
- **Rounding:** a spreadsheet may display, and then save, only a few decimals. Three decimals is about 100 m; five is about 1 m.
- **Addresses are not coordinates.** They must be looked up first.
- A column of numbers with leading zeros, such as postal codes, can lose them when a spreadsheet opens the file.

## Try it

The viewer’s [capitals example](/geojson-viewer/#ex=capitals) is a CSV. Open yours to see it on the map and convert it to [GeoJSON](/blog/geojson-format/) or [KML](/blog/kml-format/).

## The code

The source is open:

- [Recognising the columns](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts)
- [Splitting the rows](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/parseCsv.ts)
