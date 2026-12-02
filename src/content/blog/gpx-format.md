---

title: GPX, the format of GPS tracks
description: Waypoints, routes and tracks, how GPS devices and fitness apps record where you went, how the XML is read and written here, and what GPX cannot hold.
published: 2026-11-30
group: formats
---

**GPX** (GPS Exchange Format) is how GPS devices, watches and fitness apps pass positions to each other. Version 1.1, from 2004, is [published by TopoGrafix](https://www.topografix.com/GPX/1/1/) with an XML schema. It is XML, like [KML](/blog/kml-format/), but much smaller in scope: where KML describes how to *show* things on a globe, GPX records *where something was*.

![GPX has waypoints, which are single places; routes, which are places to pass through; and tracks, which record where someone actually went](/blog-media/format-gpx.svg)

## The three things it holds

| Element                          | Meaning                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| `wpt`                            | A **waypoint**: one place, such as a summit or a car park                                   |
| `rte`, with `rtept`              | A **route**: the places you plan to pass, in order. A device works out the way between them |
| `trk`, with `trkseg` and `trkpt` | A **track**: where you actually went, recorded point by point                               |

A track is cut into **segments** where recording stopped, for example when the signal was lost, so that no straight line is drawn across the gap. A route, by contrast, is only a list of places to pass: it is up to the device or program to find the road between them, which is why two programs can show the same route along different roads.

## A short track

```xml
<gpx version="1.1" creator="example" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>Morning run</name>
    <trkseg>
      <trkpt lat="47.6097" lon="-122.3422"><ele>30</ele><time>2026-11-30T08:00:00Z</time></trkpt>
      <trkpt lat="47.6105" lon="-122.3431"><ele>32</ele><time>2026-11-30T08:00:20Z</time></trkpt>
    </trkseg>
  </trk>
</gpx>
```

Latitude and longitude are named **attributes** of each point, so their order cannot be confused, unlike a bare list of numbers. `ele` is height in metres above the WGS 84 ellipsoid or sea level (devices differ), and `time` is in UTC, written as ISO 8601. The coordinate system is always WGS 84; GPX has no way to say anything else.

## What a point can carry

Besides `ele` and `time`, a point may have `name`, `cmt` (a comment), `desc`, `sym` (the name of a map symbol), `type`, and for quality, `fix`, `sat`, `hdop`, `vdop`, `pdop` (how good the satellite geometry was) and `ageofdgpsdata`. Heart rate, cadence and temperature are not in the standard: they are carried in **extensions**, elements in another namespace, such as Garmin's `gpxtpx:hr`. Each program has its own, which is why a track exported from one app can lose its heart rate in another.

## How this site reads GPX

The text is handed to the browser's own `DOMParser` as XML, which is fast, handles encodings and entities, and reports whether the file is well formed. A malformed file gives a `parsererror` document, not an exception, so the reader looks for one and shows its first line of explanation. The elements are then found by their **local name**, ignoring the namespace, because files exist in GPX 1.0 and 1.1 (different namespaces) and often with extra namespaces added by apps.

Then each part is turned into a GeoJSON feature:

- a `wpt` becomes a Point, a `rte` a LineString of its `rtept`s, and a `trk` a LineString of its one segment, or a MultiLineString if there are several, so that the gaps stay gaps;
- `name`, `desc`, `cmt`, `type`, `sym` and `time` become properties, along with a `kind` saying waypoint, route or track;
- `ele` becomes the third number of a position, an altitude;
- a point without a numeric `lat` or `lon` is skipped, and the count is reported as an error in the issue list; a file with no waypoints, routes or tracks says so by name.

[The elevation tool](/elevation-profile/) draws height along a path from terrain data instead, because GPS height is much less accurate than GPS position: often tens of metres off and noisy from one point to the next.

## How it is written

Points become `wpt` elements; lines become `trk` elements with one `trkseg` for each line; the name and description of the feature go on each. Polygons have no place in GPX and are left out, counted, and the viewer says so and suggests KML. Any property other than the name and description is dropped, and the same notice says so. The result starts with the XML declaration and the GPX 1.1 namespace, so any app can open it.

## What GPX cannot hold

It has no areas and no general named values, only a few fixed ones such as `name`, `desc` and `type` (extensions exist, but each program has its own). Converting a map file with polygons to GPX drops them, and the viewer says how many.

## On this site

The [map file viewer](/geojson-viewer/#ex=run) reads all three kinds, keeps heights as a third coordinate and writes GPX. The [photo location map](/photo-location-map/) can also save the places photos were taken as GPX.

## The code

The source is open:

- [Reading GPX](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts), with [its tests](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.test.ts)
- [Writing it](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts)
