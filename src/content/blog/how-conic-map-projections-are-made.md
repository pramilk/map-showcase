---

title: How conic map projections are made
description: How a cone laid on the globe gives the Lambert conformal conic and Albers equal-area conic, why a cone is a cylinder at one end and a plane at the other, the formulas, a worked example for Seattle and an animation of the cone flattening.
published: 2026-12-01
group: projections
order: 5
---

Set a paper cone on the globe like a hat, so that it touches along one parallel, then cut it open and unroll it. The meridians, which ran from the pole down the globe, become straight lines fanning out from the cone's tip. The parallels become arcs of circles around that tip. That is a conic projection, and it is the shape of most maps of the middle latitudes: of the United States, of Europe, and the charts pilots fly with.

<figure>
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="/blog-media/projection-conic-still.webp" />
    <img src="/blog-media/projection-conic.webp" alt="North America drawn on a cone that touches the Earth along a parallel, first at the equator and then further and further north, with the line of contact in orange; the map turns from a cylinder into something nearly flat" width="640" height="400" loading="lazy" />
  </picture>
  <figcaption>The cone touches along the orange parallel. At 0° the cone is a cylinder. As the parallel moves north the cone gets blunter, until at the pole it is a flat sheet.</figcaption>
</figure>

## The cone constant

Unrolled, the cone is a slice of a circle, with the tip at the centre. How much of the full circle it covers depends on how steep the cone is, and this is what the number **n**, the cone constant, says. A cone touching the globe along latitude φ₀ has n = sin φ₀. At latitude 47.61°, Seattle's, that is n = 0.7386, so the unrolled cone covers 0.7386 of a full circle, or 266°. A meridian λ degrees from the middle one is drawn **nλ** degrees from it on the map: each real degree of longitude is drawn as a smaller angle, because the cone is a slice of a circle and not a whole one.

The two ends of the family are familiar:

- At the equator (φ₀ = 0°) a cone is a cylinder, n = 0, and the conic projection becomes a cylindrical one.
- At the pole (φ₀ = 90°) the cone is flat, n = 1, and the projection becomes an azimuthal one.

That is the animation: the cone is moved from the equator to the pole, and the map goes from rectangular to round.

## Where it is true

Along the parallel where the cone touches the globe, the map is true to scale. The further north or south, the more the map is stretched or squeezed. The remedy is to let the cone **cut** the globe along two parallels instead of touching along one. Between the two, the map is slightly too small; outside them, too large; and at the two parallels it is exact. The two parallels are called the standard parallels, and choosing them well, about a sixth of the way in from each edge of the region, keeps the whole region's distortion small.

What remains to choose is how far apart the parallels are drawn, which is what separates the two projections here.

## Lambert conformal conic: keep the angles

With standard parallels φ₁ and φ₂, and λ measured from the central meridian:

```
n = ln(cos φ₁ / cos φ₂) / ln(tan(45° + φ₂/2) / tan(45° + φ₁/2))
F = cos φ₁ · tan(45° + φ₁/2)ⁿ / n
ρ = F / tan(45° + φ/2)ⁿ

x = ρ sin(nλ)
y = F − ρ cos(nλ)
```

The spacing of the parallels is Mercator's rule again: the distance between neighbouring parallels is stretched just enough to match the east–west stretch there, so that angles are kept, and small shapes look right. (Mercator itself is the case n = 0.) Because angles are kept, a straight line on the map is very nearly a great circle, so it is the chart of choice for aviation. The United States uses it for many state plane coordinate systems, and the Lambert conformal conic with parallels at 33° and 45° gives n = 0.6305.

## Albers equal-area conic: keep the areas

Heinrich Albers' version of 1805 spaces the parallels so that area is kept instead:

```
n = (sin φ₁ + sin φ₂) / 2
C = cos² φ₁ + 2n sin φ₁
ρ = √(C − 2n sin φ) / n

x = ρ sin(nλ)
y = ρ₀ − ρ cos(nλ)        ρ₀ is ρ at the equator
```

The parallels are spaced so that the area between each pair matches the globe's: closer together where the meridians have spread apart, and further apart where they have drawn together. It is the classic projection for thematic maps of the contiguous United States, with parallels at 29.5° and 45.5°, which gives n = 0.6028. Shapes are kept well in the middle and drift towards the edges.

## Seattle on each

Seattle is at longitude −122.33° and latitude 47.61°. With a central meridian of 96° west (the middle of the contiguous United States), it is 26.33° west of it, and so far north-west of the centre of the map.

| Projection              | Parallels       | n      | x       | y      |
| ----------------------- | --------------- | ------ | ------- | ------ |
| Lambert conformal conic | 33° and 45°     | 0.6305 | −0.3074 | 0.9240 |
| Albers equal-area conic | 29.5° and 45.5° | 0.6028 | −0.3080 | 0.8452 |

Positions are in units of the Earth's radius, with y measured from the equator. The two put Seattle at almost the same distance from the central meridian, but at different heights: the equal-area spacing and the angle-keeping spacing of the parallels differ most away from the standard parallels.

## Choosing between them

| You need                                                   | Use                                              |
| ---------------------------------------------------------- | ------------------------------------------------ |
| Directions and shapes right, such as a chart for flying    | Lambert conformal conic                          |
| Areas that compare, such as a map of counties or densities | Albers equal-area conic                          |
| A region wider than it is tall, in the middle latitudes    | either                                           |
| A region near the equator or the pole                      | a cylindrical or an azimuthal projection instead |

## The code

The explorer draws the Lambert map with parallels at 30° and 60° and the Albers map with 20° and 50°; the examples above use the parallels that are usual for the United States. The formulas are in [formulas.ts](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.ts), and a [test](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.test.ts) checks them against d3, and also checks that the Albers map keeps areas and the Lambert map keeps angles. [A script](https://github.com/pramilk/map-showcase/blob/main/scripts/generate-projection-animations.mjs) draws the animation by moving the cone's line of contact. Try them in the [map projection explorer](/map-projection-explorer/#p=albers&vs=lambert-conic&tissot=1), and read about the other families: [cylindrical](/blog/how-cylindrical-map-projections-are-made/), [world maps](/blog/how-world-map-projections-are-made/) and [azimuthal](/blog/how-azimuthal-map-projections-are-made/). The overview is in [Map projections, and what each one distorts](/blog/map-projections/).
