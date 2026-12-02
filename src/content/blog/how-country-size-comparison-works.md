---

title: How the country size comparison works
description: Why web maps distort sizes, how a country is moved over the globe without changing it, and how its true area is measured.
published: 2026-11-30
group: tools
---

On most web maps Greenland looks about as large as Africa. Africa is about fourteen times larger. The [country size comparison](/country-size-comparison/) lets you drag a country next to another and see for yourself.

## Why the map misleads

Web maps use the **Mercator** [projection](/blog/map-projections/), which keeps shapes true up close at the cost of size. Towards the poles it enlarges east to west, and has to enlarge north to south by the same amount to keep shapes. The scale factor at latitude φ is `sec φ = 1 / cos φ` in each direction, so the **area** of something is drawn about `1 / cos² φ` times too big:

![On a Mercator map a square of the same real size is drawn once at the equator, four times as big in area at 60 degrees, and about 15 times at 75 degrees](/blog-media/size-stretch.svg)

| Latitude     | Area drawn |
| ------------ | ---------- |
| 0° (equator) | 1×         |
| 45°          | 2×         |
| 60°          | 4×         |
| 75°          | about 15×  |

(1 / cos² 75° is 14.9.) At 85° it is over 130 times, and at the pole it is infinite, which is why Mercator maps stop at about 85°. The reason Mercator is used anyway is that it preserves angles: a straight line on the map is a line of constant compass heading, and streets keep their right angles at every zoom, which is what a street map needs.

Greenland (2.17 million km²) sits between 60° and 83° north, where the stretch is 4 to about 67 times in area; Africa (30.3 million km²) is about 14 times larger, but the map draws them almost the same size.

## Moving a country honestly

Adding an offset to every latitude and longitude would squash or stretch the country, because a degree of longitude is shorter near the poles: a degree is about 111 km east to west at the equator and 55 km at 60° north. Instead the whole outline is **rotated on the sphere**:

<step-through>
  <img src="/blog-media/size-steps-1.svg" alt="A country on the globe, with its middle marked" />
  <img src="/blog-media/size-steps-2.svg" alt="Rotate the globe so its middle lies where the equator meets the prime meridian" />
  <img src="/blog-media/size-steps-3.svg" alt="Rotate again from there to the chosen place" />
  <img src="/blog-media/size-steps-4.svg" alt="Draw it on the flat map, which stretches it by the latitude it is now at" />
</step-through>

A rotation moves points on a ball without changing any distance between them, so the country keeps its exact size and shape. What changes on screen is only the map's stretch at the new latitude. The rotations are done with [d3-geo](https://d3js.org/d3-geo).

Concretely, for each country:

1. Its **middle** is found: the spherical centroid of its outline (`geoCentroid`), which is the average of its points as points on the globe, not as numbers, so that a country that crosses the date line, such as Russia or Fiji, has its middle in the right place.
2. A rotation `R₁` takes that middle to longitude 0, latitude 0, the point where the equator meets the prime meridian. Every point of the outline goes through `R₁`.
3. A second rotation `R₂`, the inverse of the one that would take the chosen place to (0, 0), carries the outline from there to where you dropped it. In d3 terms each point is `R₂⁻¹(R₁(point))`.
4. The result is drawn on the map. A country that now straddles the date line is **unwrapped** (its longitudes are made continuous, with a jump of 360° removed), so that it is drawn as one piece rather than torn in two.

This is a rotation of the sphere about its centre, a rigid motion, so the two rotations compose into one. Every point keeps its distance from every other, in kilometres on the Earth. It is the same trick as turning a globe in your hands.

## True area

Areas are computed on a sphere from the outlines, not from the map, so they do not depend on any projection. `geoArea` returns the area of a spherical polygon in **steradians**, the solid angle, by summing the spherical excess of the polygon's triangles (the amount by which their angles add up to more than 180°, Girard's theorem), and multiplying by the Earth's mean radius squared (6,371.0088 km) gives square kilometres. The sphere is an approximation: the Earth is flattened, so areas near the poles are slightly off, by well under 1% for a country as a whole.

Two countries are compared by the ratio of those areas: "Greenland is 14 times smaller than Africa" is computed, not drawn. Within 5% of equal the page says "about the same size".

## Limits

The outlines are [Natural Earth](https://www.naturalearthdata.com/) at 1:110 million, public domain: simplified, without small islands, so areas are a little low for countries with many islands (Indonesia, the Philippines, Canada's Arctic). A country can be carried to 75° north or south; beyond that Mercator's stretch grows without limit. The countries on the map each have their own colour from the Okabe–Ito set, which is chosen to be distinct for most kinds of colour blindness.

## The code

The source is open:

- [Moving and measuring](https://github.com/pramilk/map-showcase/blob/main/src/features/countrysize/domain/countrySize.ts)
- [The map layers](https://github.com/pramilk/map-showcase/blob/main/src/features/countrysize/components/sizeOverlay.ts)
