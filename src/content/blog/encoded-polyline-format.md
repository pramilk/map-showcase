---

title: Encoded polylines, a route in a few characters
description: Step by step through Google’s polyline algorithm, how a line of coordinates becomes a short string, with a worked example.
published: 2026-11-30
group: formats
---

An **encoded polyline** packs a line into a string such as this, which holds three points:

```
_p~iF~ps|U_ulLnnqC_mqNvxq`@
```

Routing services send routes this way because it is far shorter than writing out the numbers. The method is [published by Google](https://developers.google.com/maps/documentation/utilities/polylinealgorithm), and the three points above are its example: (38.5, −120.2), (40.7, −120.95) and (43.252, −126.453).

## Two ideas

**Store differences.** Neighbouring points on a line are close, so after the first point only the change from the previous one is kept. The second point above is stored as +2.2 and −0.75.

**Use fewer bytes for smaller numbers.** Each number is written with as many characters as it needs.

## Encoding one number

<step-through>
  <img src="/blog-media/polyline-steps-1.svg" alt="38.5 multiplied by 100,000 is 3,850,000" />
  <img src="/blog-media/polyline-steps-2.svg" alt="Shifted left one bit it is 7,700,000" />
  <img src="/blog-media/polyline-steps-3.svg" alt="Cut into 5-bit pieces, lowest first: 00000, 10001, 11111, 01010, 00111" />
  <img src="/blog-media/polyline-steps-4.svg" alt="Adding 32 to all but the last, then 63, gives the characters _p~iF" />
</step-through>

1. Multiply by 100,000 and round to a whole number.
2. Shift left by one bit. If the number was negative, flip every bit. The lowest bit now records the sign, and the value is never negative.
3. Cut into pieces of 5 bits, starting from the lowest.
4. Add 32 to every piece except the last, to say “more follows”. Add 63 to each, which lands in the printable characters, and write it.

Points are written **latitude first**, then longitude, one after the other with nothing between. This is the opposite of [GeoJSON](/blog/geojson-format/).

## Decoding

Reading is the same steps backwards, and it is why the "more follows" flag exists: the reader does not know how many characters a number takes until it meets one below 32.

1. Subtract 63 from the character's code. If the result is 32 or more, a further character follows.
2. Keep the lower 5 bits, and put them in place, lowest group first.
3. When a character below 32 arrives, the number is complete. If its lowest bit is 1 the number was negative: shift right and flip all bits; otherwise just shift right.
4. Add it to the running latitude, and read the next number into the running longitude. Divide both by the precision factor.

Because each number is only a **difference**, an error is not local: one lost or changed character shifts every later point by the same amount, which is why a damaged polyline ends up somewhere else on the map and not merely a little crooked.

## An example, by hand

Take two points close together, (47.6097, −122.3422) and (47.6105, −122.3431). Multiplied by 100,000 and rounded they are (4,760,970, −12,234,220) and (4,761,050, −12,234,310). The first is written in full. The second is stored as the difference, (+80, −90): two small numbers that take **two characters each** (a number from −15 to 15 would take one), where the full values take five or six. That is the saving: a route of 1,000 points about 10 m apart is a few kilobytes as an encoded polyline and several times that as a list of numbers in GeoJSON.

## Precision 5 and 6

Multiplying by 100,000 keeps five decimals, about 1 m. Some routing engines (OSRM and Valhalla, for example) multiply by 1,000,000 instead ("polyline6"), which keeps about 10 cm. The string does not say which was used. Reading a polyline6 as precision 5 puts the points ten times too far from zero, often off the globe (a latitude of 476 degrees), which is how the [viewer](/geojson-viewer/#ex=polyline) tells them apart: it reads the polyline at precision 5, and if any point is beyond ±90° latitude or ±180° longitude, it tries 6.

## What the reader checks

- Only the characters `?` to `~` (codes 63 to 126) can appear. Anything else, such as a space, means the string was pasted with something extra.
- Text copied out of a JSON file or a program often arrives wrapped in quotes with every backslash doubled (`\`). The reader removes surrounding quotes and undoes that doubling before decoding, since a single backslash is a legitimate polyline character (code 92).
- A number that never ends, or a latitude without its longitude, means the string was cut short, and the error says near which character.
- A single number may not run past seven characters (35 bits are refused), which no real coordinate difference needs.

## How it is written

The writer works in `lon, lat` internally, as GeoJSON does, and swaps to latitude first when encoding. Each coordinate is multiplied and rounded, the difference from the previous one is taken, and it is written by the steps above. A line becomes one polyline, a point also one; a polygon has no polyline form, so the viewer says it was left out.

## Limits

A polyline holds one line: no names, no heights, no areas. It is made for machines; it cannot be edited by hand, and a lost or escaped character (a backslash in source code, for example) spoils everything after it. Google's own services also use it for **encoded polygons** in some requests and in the Directions API's `overview_polyline`, which is simplified: it is a coarse picture of the route, not every point.

The code that [reads](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts) and [writes](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts) them here is short; the [tests](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.test.ts) include Google's own example.
