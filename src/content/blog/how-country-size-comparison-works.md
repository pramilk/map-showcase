---

title: How the country size comparison works
description: Why web maps distort sizes, how a country is moved over the globe without changing it, and how its true area is measured.
published: 2026-11-30
group: tools
---

On most web maps Greenland looks about as large as Africa. Africa is about fourteen times larger. The [country size comparison](/country-size-comparison/) lets you drag a country next to another and see for yourself.

## Why the map misleads

Web maps use the **Mercator** [projection](/blog/map-projections/), which keeps shapes true up close at the cost of size. Towards the poles it enlarges east to west, and has to enlarge north to south by the same amount to keep shapes. The area of something at latitude φ is drawn about 1 / cos²φ times too big:

![On a Mercator map a square of the same real size is drawn once at the equator, four times as big in area at 60 degrees, and about 15 times at 75 degrees](/blog-media/size-stretch.svg)

| Latitude     | Area drawn |
| ------------ | ---------- |
| 0° (equator) | 1×         |
| 45°          | 2×         |
| 60°          | 4×         |
| 75°          | about 15×  |

## Moving a country honestly

Adding an offset to every latitude and longitude would squash or stretch the country, because a degree of longitude is shorter near the poles. Instead the whole outline is **rotated on the sphere**:

<step-through>
  <img src="/blog-media/size-steps-1.svg" alt="A country on the globe, with its middle marked" />
  <img src="/blog-media/size-steps-2.svg" alt="Rotate the globe so its middle lies where the equator meets the prime meridian" />
  <img src="/blog-media/size-steps-3.svg" alt="Rotate again from there to the chosen place" />
  <img src="/blog-media/size-steps-4.svg" alt="Draw it on the flat map, which stretches it by the latitude it is now at" />
</step-through>

A rotation moves points on a ball without changing any distance between them, so the country keeps its exact size and shape. What changes on screen is only the map’s stretch at the new latitude. The rotations are done with [d3-geo](https://d3js.org/d3-geo).

## True area

Areas are computed on a sphere of radius 6,371 km from the outlines, so they do not depend on any map.

## Limits

The outlines are [Natural Earth](https://www.naturalearthdata.com/) at 1:110 million, public domain: simplified, without small islands. A country can be carried to 75° north or south; beyond that Mercator’s stretch grows without limit.

## The code

The source is open:

- [Moving and measuring](https://github.com/pramilk/map-showcase/blob/main/src/features/countrysize/domain/countrySize.ts)
- [The map layers](https://github.com/pramilk/map-showcase/blob/main/src/features/countrysize/components/sizeOverlay.ts)
