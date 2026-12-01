---

title: How cylindrical map projections are made
description: Equirectangular, Mercator, Gall–Peters and transverse Mercator, each built from one rule for latitude, with the formulas, a worked example for Seattle and an animation of one turning into another.
published: 2026-12-01
group: projections
order: 2
---

Wrap a cylinder around the globe so that it touches along the equator, carry every point onto it, and unroll it. You get a rectangle. Meridians become evenly spaced vertical lines and parallels become horizontal lines. Every cylindrical projection does this, and they differ in one choice only: how far from the equator each parallel is drawn.

<figure>
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="/blog-media/projection-cylindrical-still.webp" />
    <img src="/blog-media/projection-cylindrical.webp" alt="The world drawn in the equirectangular, Gall–Peters and Mercator projections in turn, as one turns smoothly into the next, with equal circles that change shape and size" width="640" height="380" loading="lazy" />
  </picture>
  <figcaption>One rule turning into the next. The orange circles are equal circles on the globe; what happens to them is the distortion.</figcaption>
</figure>

## What every cylindrical map shares

Longitude λ and latitude φ are in radians below, on a globe of radius 1. Multiply by the Earth's radius, 6,371 km, to get distances on a map that is true to scale where the cylinder touches the globe.

The east–west position is always **x = λ**. That has a consequence worth seeing. A parallel at latitude φ is really a small circle, shorter than the equator by the factor cos φ, but it is drawn as long as the equator. So every cylindrical map stretches east–west by **1 ÷ cos φ** at latitude φ. At Seattle, latitude 47.6°, that is 1.48: everything is drawn about a half as wide again as it should be. The projections differ in what they do about the north–south direction to make up for it.

## Equirectangular: leave latitude alone

```
x = λ
y = φ
```

The simplest rule: latitude is used as it is. It stretches east–west and does nothing north–south, so it keeps neither shapes nor areas. Its use is not looks but ease: a pixel is a fixed number of degrees, so global elevation grids, satellite mosaics and the textures wrapped round 3D globes use it. It is also called _plate carrée_, flat square.

## Mercator: stretch north–south by the same amount

Mercator asks for angles to be kept, so that a small shape looks like itself. Look at a tiny square on the globe at latitude φ. The cylinder stretches it east–west by 1 ÷ cos φ. To keep it square, it must be stretched north–south by the same factor, at every latitude. So the height of a parallel grows by 1 ÷ cos φ for each step north, and the distance from the equator is the sum of all those steps:

```
dy/dφ = 1 / cos φ
y = ∫ dφ / cos φ = ln tan(45° + φ / 2)
```

That is Mercator's formula. Near the poles 1 ÷ cos φ grows without limit, so y does too and the poles cannot be drawn. Two useful things follow. Because angles are kept, a line of constant compass bearing is straight on the map, which is why it was the sailor's projection. And because the stretch is the same in both directions, area is stretched by its square: **1 ÷ cos² φ**. At Seattle that is 2.2 times; at 72° north, about the middle of Greenland, it is 10.5 times. Greenland looks as large as Africa, and is about fourteen times smaller.

**Web Mercator** is the same formula on a sphere, cut off where y reaches π, which happens at a latitude of 85.0511°. With x running over the same range, the world is a square, and a square divides neatly into [map tiles](/blog/what-is-pmtiles/) at every zoom.

## Gall–Peters: keep the areas instead

Archimedes found that on a sphere, the area of a band between two parallels is 2π times the radius times the band's _height_, measured along the axis. Heights are sines: the band from the equator up to latitude φ is as high as sin φ. So if each parallel is drawn at **y = sin φ**, a band of the map has area proportional to the area of the band on the globe, whatever the latitude. That is Lambert's cylindrical equal-area projection of 1772.

It is very tall and thin. To make it less so, Gall let the cylinder cut the globe along two parallels, 45° north and south, instead of touching at the equator. Scale the width by cos 45° and the height by 1 ÷ cos 45° and the areas still match, with shapes that are less extreme:

```
x = λ cos 45°
y = sin φ / cos 45°
```

At Seattle shapes are stretched east–west by 1.05 and squeezed north–south by 0.95, so they are nearly right there; they get much worse near the equator and the poles. James Gall published this in 1855, and Arno Peters promoted it in the 1970s as a fairer map than Mercator.

## Transverse Mercator: turn it on its side

Turn the cylinder a quarter turn, so that it touches along a meridian, and apply the Mercator rule. Everything that was true along the equator is now true along that meridian, and distortion grows with distance east or west of it instead of north or south. With b = cos φ sin λ, where λ is now measured from the central meridian:

```
x = ½ ln((1 + b) / (1 − b))
y = atan2(tan φ, cos λ)
```

It suits countries and zones that are long north to south, and it is the basis of the UTM grid, which has sixty zones each 6° wide with its own central meridian. Seattle lies in zone 10, whose central meridian is 123° west. Seattle is 0.67° east of it, so the formula gives x = 0.0079, about 50 km east of the meridian, and y = 0.831, almost the same as its latitude, since little distortion is felt so close to the line. A whole-world transverse Mercator is only a curiosity: far from the central meridian it folds back on itself.

## The same place, four ways

Seattle is at longitude −122.33° and latitude 47.61°. Positions are in units of the Earth's radius; multiply by 6,371 km for kilometres.

| Projection                                   | x       | y      | Note                                                                        |
| -------------------------------------------- | ------- | ------ | --------------------------------------------------------------------------- |
| Equirectangular                              | −2.1351 | 0.8310 | x and y are the angles in radians                                           |
| Mercator                                     | −2.1351 | 0.9473 | 6,035 km north of the equator, against 5,294 km for the equirectangular map |
| Gall–Peters                                  | −1.5097 | 1.0445 | narrower and taller than the other two                                      |
| Transverse Mercator, central meridian 123° W | 0.0079  | 0.8310 | measured from the zone's centre line                                        |

## Choosing between them

| You need                                                          | Use                                                                                           |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Compass bearings, or streets that keep their angles at every zoom | Mercator or Web Mercator                                                                      |
| Areas that compare fairly                                         | Gall–Peters (or, for a nicer world, [Equal Earth](/blog/how-world-map-projections-are-made/)) |
| A grid where a pixel is a fixed number of degrees                 | Equirectangular                                                                               |
| A narrow strip running north to south                             | Transverse Mercator                                                                           |

## The code

The formulas above are written out in [formulas.ts](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.ts), and a [test](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.test.ts) checks each against d3, the library the explorer draws with. The animation is made by [a script](https://github.com/pramilk/map-showcase/blob/main/scripts/generate-projection-animations.mjs) that blends two projections' formulas point by point. Try them in the [map projection explorer](/map-projection-explorer/#p=mercator&vs=gall-peters&tissot=1), and see the other families: [world maps](/blog/how-world-map-projections-are-made/), [azimuthal](/blog/how-azimuthal-map-projections-are-made/) and [conic](/blog/how-conic-map-projections-are-made/). The overview is in [Map projections, and what each one distorts](/blog/map-projections/).
