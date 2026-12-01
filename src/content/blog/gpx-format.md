---

title: GPX, the format of GPS tracks
description: Waypoints, routes and tracks, how GPS devices and fitness apps record where you went, and what GPX cannot hold.
published: 2026-11-30
group: formats
---

**GPX** (GPS Exchange Format) is how GPS devices, watches and fitness apps pass positions to each other. Version 1.1 is [published by TopoGrafix](https://www.topografix.com/GPX/1/1/). It is XML, like [KML](/blog/kml-format/), but much smaller in scope.

![GPX has waypoints, which are single places; routes, which are places to pass through; and tracks, which record where someone actually went](/blog-media/format-gpx.svg)

## The three things it holds

| Element                          | Meaning                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| `wpt`                            | A **waypoint**: one place, such as a summit or a car park                                   |
| `rte`, with `rtept`              | A **route**: the places you plan to pass, in order. A device works out the way between them |
| `trk`, with `trkseg` and `trkpt` | A **track**: where you actually went, recorded point by point                               |

A track is cut into **segments** where recording stopped, for example when the signal was lost, so that no straight line is drawn across the gap.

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

Latitude and longitude are named attributes, so their order cannot be confused. `ele` is height in metres and `time` is in UTC.

## What GPX cannot hold

It has no areas and no general named values, only a few fixed ones such as `name`, `desc` and `type` (extensions exist, but each program has its own). Converting a map file with polygons to GPX drops them, and the viewer says how many.

## On this site

The [map file viewer](/geojson-viewer/#ex=run) reads all three, keeps heights as a third coordinate and writes GPX. The [elevation tool](/elevation-profile/) draws height along a path from terrain data rather than from GPS heights, which are often noisy.

## The code

The source is open:

- [Reading GPX](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts)
- [Writing it](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts)
