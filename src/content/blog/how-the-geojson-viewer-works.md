---

title: How the map file viewer works
description: Turning KML, GPX, WKT, CSV and polylines into one model, the mistakes that put data in the wrong place, and how length and area are measured.
published: 2026-11-30
group: tools
---

The [map file viewer](/geojson-viewer/) opens a file of places, lines and areas, shows it on a map, says what is wrong with it and writes it out in another format. All of it happens in your browser.

Map data comes in many formats that say much the same thing in different ways. Rather than write every conversion from every format to every other, the viewer turns each into one model, **GeoJSON**, and does all its work on that:

<step-through>
  <img src="/blog-media/geofile-steps-1.svg" alt="The format is recognised from how the text begins" />
  <img src="/blog-media/geofile-steps-2.svg" alt="Each format has a reader that produces the same GeoJSON model" />
  <img src="/blog-media/geofile-steps-3.svg" alt="The model is checked, and fixes are applied if asked" />
  <img src="/blog-media/geofile-steps-4.svg" alt="The model is drawn on the map and written out in the chosen format" />
</step-through>

## The formats

| Format           | Used for                                  | Position order                 | More                                               |
| ---------------- | ----------------------------------------- | ------------------------------ | -------------------------------------------------- |
| GeoJSON          | web maps and APIs                         | longitude, latitude            | [GeoJSON](/blog/geojson-format/)                   |
| KML              | Google Earth, sharing places with styling | longitude, latitude            | [KML](/blog/kml-format/)                           |
| GPX              | GPS devices and fitness apps              | named `lat` and `lon`          | [GPX](/blog/gpx-format/)                           |
| WKT              | databases                                 | longitude, latitude            | [WKT](/blog/wkt-format/)                           |
| CSV              | spreadsheets                              | whatever the columns are named | [CSV](/blog/csv-with-coordinates/)                 |
| Encoded polyline | routes in web services                    | latitude, longitude            | [Encoded polyline](/blog/encoded-polyline-format/) |

## The model

A GeoJSON **feature** is a shape, called its geometry, with a set of named values, called properties. A geometry is a point, a line, a polygon (an area), several of any of these, or a collection:

```json
{
  "type": "Feature",
  "properties": { "name": "Pike Place Market" },
  "geometry": { "type": "Point", "coordinates": [-122.3422, 47.6097] }
}
```

## Recognising the format

The first characters usually settle it. `{` or `[` is GeoJSON. `<` followed by a `kml` or `gpx` element is that format. A word such as `POINT` or `POLYGON` starts **WKT**, the text format many databases use. A first line naming latitude and longitude columns, or a WKT column, is CSV. A single run of punctuation and letters is tried as an **encoded polyline**.

## Reading each one

KML and GPX are XML, which the browser parses itself. The others are read by hand-written parsers, in a [Web Worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API) so that a large file does not freeze the page.

An encoded polyline packs a line into very little text. Each coordinate is multiplied by 100,000 and rounded to a whole number. Only the difference from the previous point is kept, since neighbours are close and differences are small. Each number is then cut into pieces of 5 bits, and each piece becomes one printable character. Some tools multiply by 1,000,000 instead; if reading with 100,000 puts points off the globe, the viewer tries the larger factor.

## The mistake that moves data to another continent

People say "latitude, longitude". GeoJSON, like a graph, puts the horizontal value first: **longitude, latitude**. Data written the other way round lands somewhere else entirely, or off the map:

![Pike Place Market written as longitude then latitude is in Seattle; swapped, the second value is -122, which is not a latitude](/blog-media/geofile-order.svg)

Latitude only runs from −90 to 90, so a second value of −122 gives the mistake away. "Swap lat and lon" turns every pair round.

Another common cause is coordinates that are not degrees at all. A projected system such as UTM measures in metres, giving values in the hundreds of thousands. The viewer says so rather than drawing them.

## Rings and winding

A polygon is made of **rings**: closed loops whose last point repeats the first. The first ring is the outline and the rest are holes. [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946), the standard, asks for outlines to run counter-clockwise and holes clockwise. This is called **winding**. "Repair shapes" closes open rings, drops repeated points and reverses rings that run the wrong way.

![An outline running counter-clockwise around a hole running clockwise](/blog-media/geofile-winding.svg)

Which way a ring runs is read from the sign of its area, summed edge by edge.

The report also flags shapes with too few points, ids and properties the standard does not allow, a coordinate system named in the file (GeoJSON is always WGS 84, the system GPS uses) and lines that cross longitude 180, which most maps draw the long way round the world.

## Length and area

Lengths are great-circle distances on a sphere of radius 6,371 km, added up along the line. Areas are computed on the same sphere, with holes subtracted. The Earth is slightly flattened, so these can differ from measurements on the ellipsoid by up to about half a percent. The [distance tool](/distance-bearing-calculator/) uses the ellipsoid when that matters.

## Writing it out

Not every format can hold everything. GPX has points, routes and tracks but no areas. A polyline holds lines only, with no names. CSV keeps one row per feature, with the shape as WKT when it is not a point. The viewer lists what was left out.

## Limits

- Input is limited to 20 million characters.
- KMZ and Shapefiles are not read yet.
- Data longer than 2,000 characters is not put in the page address, so it cannot be shared as a link.
- The coordinates must be longitude and latitude. Projected coordinates are not converted here.

The code is open: the [readers](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts), the [checks](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoValidate.ts) and the [writers](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts).
