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

## Precision 5 and 6

Multiplying by 100,000 keeps five decimals, about 1 m. Some routing engines multiply by 1,000,000 instead (“polyline6”). The string does not say which was used. Reading a polyline6 as precision 5 puts the points ten times too far from zero, often off the globe, which is how the [viewer](/geojson-viewer/#ex=polyline) tells them apart.

## Limits

A polyline holds one line: no names, no heights, no areas. It is made for machines; it cannot be edited by hand, and a lost or escaped character (a backslash in source code, for example) spoils everything after it.

The code that [reads](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoReaders.ts) and [writes](https://github.com/pramilk/map-showcase/blob/main/src/shared/geodata/geoWriters.ts) them here is short.
