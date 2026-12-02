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

Names are compared ignoring case, spaces and punctuation, so `Latitude`, `LAT` and `lat (deg)` all match. Latitude may be called `lat`, `latitude`, `y`, `latdd` or `decimallatitude`, among others; longitude `lon`, `lng`, `long`, `longitude`, `x`, `londd` or `decimallongitude`. For lines and areas, use one column named `wkt`, `geometry`, `geom` or `shape` holding [WKT](/blog/wkt-format/). Every other column becomes a property, with plain numbers read as numbers and everything else kept as text.

A file is taken to be CSV when its first line, split by the delimiter, has a WKT column or both a latitude and a longitude column. That test is what lets the viewer recognise the format when you paste text without saying what it is.

## How the file is read

A CSV looks trivial and is not, which is why a CSV reader is never `text.split(',')`. This site's is a small state machine over the characters, following [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180):

- Outside quotes, a **delimiter** ends the field and a **line break** ends the row. A carriage return before the line break is ignored, so files from Windows and Unix read alike.
- A field that starts with `"` is **quoted**. Inside it, delimiters and line breaks are ordinary text, so `"Museum, art"` is one field and a quoted field can span several lines. A doubled `""` inside quotes is one literal quote.
- A quote in the middle of an *unquoted* field is an error, reported with its position, as is a quoted field that never closes; the reader does not guess.
- Blank lines are skipped.

The delimiter is **detected** from the first line: the commonest of comma, semicolon, tab and bar wins. Spreadsheets in countries that write decimals with a comma (France, Germany, Brazil) save with semicolons, and their numbers look like `47,6097`. When the delimiter is not a comma, a number of the form `digits,digits` is read as a decimal. When it *is* a comma, that rule is off, as `47,6097` would then be two fields.

Rows whose coordinates are empty or not numbers are skipped, and the warning says how many and which rows (the first five, counted as a spreadsheet counts them, with the header as row 1).

### Numbers that are not numbers

Which columns to turn into numbers is a quiet decision. The rule is strict: a value is a number only if it matches `-?(0|[1-9]\d*)(\.\d+)?`. That keeps a postal code such as `02134`, a phone number or an identifier with a leading zero as the text it is, and turns `900` and `-3.5` into numbers a map can use for colour or size.

## How it is written

An all-points collection is written with `longitude` and `latitude` columns, which is what spreadsheets and most importers expect. Anything else (lines or areas) gets one `wkt` column. The other columns are the properties, in the order they were first seen across all the features. A value is quoted when it holds a comma, a quote, a line break, or leading or trailing space, and quotes inside are doubled.

## Traps

- **Latitude and longitude swapped.** A point that lands in the ocean, or in the wrong hemisphere, is usually a swap. Latitude cannot exceed 90, so a file with a column of numbers up to 180 has them the other way round.
- **Excel and encodings.** A file saved as "CSV UTF-8" may begin with an invisible byte-order mark; one saved in an older Windows code page garbles accents. Save as UTF-8.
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
