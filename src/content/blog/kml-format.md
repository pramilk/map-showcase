---

title: KML, the Google Earth format
description: How a KML file is arranged into folders and placemarks, how its coordinates are written, and what is lost when converting it.
published: 2026-11-30
group: formats
---

**KML** (Keyhole Markup Language) began with the program that became Google Earth, and is now a standard of the [Open Geospatial Consortium](https://www.ogc.org/standards/kml/). It describes not only shapes but how to show them: icons, colours, folders and viewpoints.

![A KML file is a tree: a document holds folders, folders hold placemarks, and a placemark holds a name, a style and a shape](/blog-media/format-kml.svg)

## A complete file

```xml
<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Placemark>
    <name>Pike Place Market</name>
    <Point>
      <coordinates>-122.3422,47.6097,0</coordinates>
    </Point>
  </Placemark>
</kml>
```

It is **XML**: nested elements written between angle brackets. A **Placemark** is one thing on the map.

## Coordinates

Each position is `longitude,latitude` with an optional `,height`, with **no spaces inside a position**. Positions are separated by spaces or new lines:

```
-122.34,47.61 -122.33,47.62,15
```

A space after a comma is the usual hand-editing mistake: it breaks one position into two. As in [GeoJSON](/blog/geojson-format/), longitude comes first, and the numbers are WGS 84 degrees.

## Shapes and data

A placemark can hold a `Point`, a `LineString`, a `Polygon` with an `outerBoundaryIs` and any number of `innerBoundaryIs` holes, or a `MultiGeometry` holding several. Google’s extension `gx:Track` records positions over time. Named values go in `ExtendedData`.

## KMZ

A **KMZ** file is a zip archive holding a KML file, usually named `doc.kml`, along with any pictures it uses.

## What this site reads

The [map file viewer](/geojson-viewer/#ex=wonders) turns placemarks into features, keeping the name, description and extended data as properties. It does **not** draw KML styles, ground overlays or network links, and does not yet open KMZ: unzip it first. Converting KML to a data format therefore keeps what is where, but loses how it looked.

## Strengths and limits

KML is good for showing a collection of places to a person. For passing data between programs, [GeoJSON](/blog/geojson-format/) is smaller and simpler.

## The code

The source is open:

- [Reading KML](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts)
- [Writing it](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts)
