---

title: How azimuthal map projections are made
description: Orthographic, stereographic, gnomonic, azimuthal equidistant and Lambert azimuthal equal-area, all made by one rule with a different distance from the centre, with the formulas, a worked example for Seattle to London and an animation of the viewpoint moving in.
published: 2026-12-01
group: projections
order: 4
---

Lay a flat sheet against the globe so that it touches at one point, the centre of the map. Every other place can be described from that point by two things: the **direction** you would set off in, and the **distance** to it, as an angle measured round the Earth. An azimuthal projection keeps the direction exactly, so that from the centre every place is in the right compass direction on the map. It differs from the others only in how the angle is turned into a distance on the sheet.

<figure>
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="/blog-media/projection-azimuthal-still.webp" />
    <img src="/blog-media/projection-azimuthal.webp" alt="The Earth seen with the viewpoint moving in from infinitely far away, to the far side of the Earth, to its centre, so that the orthographic map turns into the stereographic and then the gnomonic" width="520" height="520" loading="lazy" />
  </picture>
  <figcaption>The viewpoint moves in. The orange circles are equal circles on the globe; the edge of the picture is 72° from the centre.</figcaption>
</figure>

## The one rule

Let c be the angle, seen from the Earth's centre, between the map's centre and a place, and R the Earth's radius. The place is drawn at a distance ρ from the middle of the map, in the direction it lies:

```
x = ρ sin θ        θ is the compass direction from the centre:
y = ρ cos θ        0° is north and 90° is east, with north up on the map
```

The five projections are five choices of ρ as a function of c:

| Projection                   | Distance from the middle ρ | What it keeps                           |
| ---------------------------- | -------------------------- | --------------------------------------- |
| Orthographic                 | R sin c                    | the view from far away                  |
| Stereographic                | 2R tan(c ÷ 2)              | angles, so that small shapes look right |
| Gnomonic                     | R tan c                    | great circles as straight lines         |
| Azimuthal equidistant        | R c                        | true distance from the centre           |
| Lambert azimuthal equal-area | 2R sin(c ÷ 2)              | areas                                   |

To compute a point from its longitude λ and latitude φ, with the map centred on longitude λ₀ and latitude φ₀, first find the angle c, and the direction comes along with it:

```
cos c = sin φ₀ sin φ + cos φ₀ cos φ cos(λ − λ₀)
x = k cos φ sin(λ − λ₀)
y = k (cos φ₀ sin φ − sin φ₀ cos φ cos(λ − λ₀))
```

where k = ρ ÷ (R sin c) is the only thing that changes between the projections: 1 for orthographic, 2 ÷ (1 + cos c) for stereographic, 1 ÷ cos c for gnomonic, c ÷ sin c for equidistant and √(2 ÷ (1 + cos c)) for equal-area.

## Three of them are views

The first three can be made by looking at the globe from a point on the line through its centre and the map's centre, and drawing where each line of sight meets the sheet. Let D be how far from the centre the eye is, on the far side, in Earth radii. Then

```
ρ = R (D + 1) sin c / (D + cos c)
```

- **Orthographic** is the eye infinitely far away (D → ∞). Rays are parallel, which gives the familiar picture of the Earth as a ball seen from space. Only one hemisphere shows, and the edges are squeezed to nothing: ρ = R sin c stops growing as c approaches 90°.
- **Stereographic** is the eye at the opposite side of the Earth (D = 1), looking through it. Distances stretch towards the edge, ρ = 2R tan(c ÷ 2), so the opposite point is off at infinity. The stretching is exactly even in every direction, so small shapes keep their shape: the map is conformal, and every circle on the globe is a circle on the map.
- **Gnomonic** is the eye at the centre of the Earth (D = 0). A plane through the centre of the Earth cuts the globe in a great circle, and cuts the flat sheet in a straight line, so **every great circle is a straight line**. That makes it the map for planning the shortest route: draw a straight line, and read off the places it passes. The cost is that distortion explodes towards the edge, ρ = R tan c, so less than a hemisphere can be shown.

The animation above moves the eye in from D = ∞ through D = 1 to D = 0.

The other two are not views. **Equidistant** just sets ρ = R c, so the distance from the centre is the true distance along the surface. Range rings round an airport are circles on it, and the polar version is on the emblem of the United Nations. **Lambert's equal-area** sets ρ = 2R sin(c ÷ 2), which is the length of the straight chord from the centre to the place through the Earth. It turns out that this exactly balances the stretch round the circle against the squeeze along it, so areas are kept. The European Union's statistical grid uses it.

## One journey, five distances

Take Seattle as the centre and London as the place. They are 69.25° of arc apart, which is 7,700 km along the surface. Here is how far from the middle of the map London is drawn on each, in kilometres on a map that is true to scale at the centre:

| Projection                   | Distance from Seattle on the map |
| ---------------------------- | -------------------------------- |
| Orthographic                 | 5,958 km                         |
| Lambert azimuthal equal-area | 7,240 km                         |
| Azimuthal equidistant        | 7,700 km                         |
| Stereographic                | 8,798 km                         |
| Gnomonic                     | 16,815 km                        |

Only the equidistant map gets the distance right, because that is its one job. The orthographic map shrinks it, the stereographic stretches it by about a seventh, and the gnomonic map stretches it more than twofold, because London is already far towards its edge. In every one of them London is in the same direction from Seattle: that is the azimuthal rule.

## Choosing between them

| You need                                                      | Use                          |
| ------------------------------------------------------------- | ---------------------------- |
| The Earth as a globe, to turn and look at                     | Orthographic                 |
| A pole, or anywhere that circles must stay circles            | Stereographic                |
| The shortest route as a straight line                         | Gnomonic                     |
| True distances from one place, such as ranges from an airport | Azimuthal equidistant        |
| A continent or a polar region with areas that compare         | Lambert azimuthal equal-area |

## The code

The formulas are in [formulas.ts](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.ts), and a [test](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.test.ts) checks them against d3. d3 draws the stereographic map at half the textbook size, with the same shape, and the test says so. [A script](https://github.com/pramilk/map-showcase/blob/main/scripts/generate-projection-animations.mjs) draws the animation by moving the eye. Try them in the [map projection explorer](/map-projection-explorer/#p=orthographic&vs=gnomonic&tissot=1), where dragging the globe turns it, and read about the other families: [cylindrical](/blog/how-cylindrical-map-projections-are-made/), [world maps](/blog/how-world-map-projections-are-made/) and [conic](/blog/how-conic-map-projections-are-made/). The overview is in [Map projections, and what each one distorts](/blog/map-projections/).
