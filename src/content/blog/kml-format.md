---

title: KML, the Google Earth format
description: How a KML file is arranged into folders and placemarks, how its coordinates, styles and colours are written, how this site reads and writes it, and what is lost when converting it.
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

A placemark can hold a `Point`, a `LineString`, a `LinearRing`, a `Polygon` with an `outerBoundaryIs` and any number of `innerBoundaryIs` holes, or a `MultiGeometry` holding several. Google's extension `gx:Track` records positions over time, as a list of `gx:coord` elements whose three numbers are separated by spaces, not commas. Named values go in `ExtendedData`, either as `Data` elements with a `name` attribute and a `value`, or as `SimpleData` inside a `SchemaData`.

Two details trip people up:

- **Polygons keep their winding.** KML says the outer boundary runs counter-clockwise, but most readers, this one included, accept either, since the roles are given by `outerBoundaryIs` and `innerBoundaryIs`, not by direction.
- **Heights are not always heights.** `altitudeMode` says whether the third number is above the ground (`relativeToGround`), above sea level (`absolute`) or ignored (`clampToGround`, the default), and `extrude` draws a wall down to the ground. They change how Google Earth draws, not what the data is.

## Style: the part that is not data

What makes KML different from the data formats is that it carries the **look**: a `Style` (an `IconStyle` with a picture and scale, a `LineStyle` with a colour and width, a `PolyStyle` with fill) either inside a placemark or shared by `styleUrl="#id"`, plus `StyleMap` for a normal and a highlighted look. Colours are written `aabbggrr`, alpha first and then **blue, green, red**: `ff0000ff` is opaque *red*. It is the reverse of the `#rrggbb` of the web, and another common mistake.

A file can also hold `Folder` and `Document` containers, `NetworkLink` (fetch more KML from a URL, perhaps again and again), `GroundOverlay` (a picture draped on the Earth), `ScreenOverlay`, `Camera` and `LookAt` viewpoints and `gx:Tour`. A reader that only wants the places ignores them, which is what this site does.

## KMZ

A **KMZ** file is a zip archive holding a KML file, usually named `doc.kml`, along with any pictures it uses. The zip is why a KMZ is often a fraction of the size of the KML: the XML is very repetitive and compresses well.

## How this site reads KML

The file is parsed by the browser's `DOMParser` as XML, and a malformed file is reported with the parser's first line of explanation. Elements are matched by local name, ignoring namespaces, since KML 2.1, 2.2 and the `gx:` extensions all appear. Every `Placemark` anywhere in the tree becomes a feature, so folders do not matter.

Each coordinate string is split on whitespace into tuples, and each tuple on commas. A tuple that is not two or three finite numbers is skipped, and the number skipped is reported with a reminder of the rule about spaces. Shapes become GeoJSON: a `Polygon` is its outer ring followed by its holes, a `gx:Track` a LineString, and a `MultiGeometry` becomes a MultiPoint, MultiLineString or MultiPolygon if all its parts are the same kind, and a GeometryCollection if they are not. The placemark's `name`, `description` and extended data become properties.

It does **not** draw KML styles, ground overlays or network links, and does not yet open KMZ: unzip it first. Converting KML to a data format therefore keeps what is where, but loses how it looked. A KML with no `Placemark` at all says so, and says what is not drawn.

## How it is written

Each feature becomes a `Placemark` with its name and description, its geometry (with `outerBoundaryIs` and `innerBoundaryIs` for polygons) and, if it has other properties, an `ExtendedData` block. Text is escaped for XML, so a `&` or `<` in a name cannot break the file.

## Strengths and limits

KML is good for showing a collection of places to a person, with pictures and colours, in Google Earth, Google Maps and many other programs. For passing data between programs, [GeoJSON](/blog/geojson-format/) is smaller and simpler, and for GPS recordings, [GPX](/blog/gpx-format/) is the common language.

## The code

The source is open:

- [Reading KML](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts)
- [Writing it](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts)
