---

title: How world map projections are made
description: Sinusoidal, Mollweide, Equal Earth, Natural Earth, Robinson, Goode homolosine and Winkel tripel, with the formulas, the iteration Mollweide needs, a worked example for Seattle and an animation of one turning into another.
published: 2026-12-01
group: projections
order: 3
---

A cylindrical map stretches the poles as wide as the equator. The projections here avoid that by drawing each parallel **shorter the nearer it is to a pole**. Parallels stay straight and horizontal, the middle meridian stays straight and vertical, and the other meridians bend inwards, which gives the rounded outline of a globe. The family is called _pseudocylindrical_, and the maps are the ones usually chosen for a picture of the whole world.

<figure>
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="/blog-media/projection-world-still.webp" />
    <img src="/blog-media/projection-world.webp" alt="The world drawn in the sinusoidal, Mollweide, Equal Earth, Robinson and Winkel tripel projections in turn, each smoothly turning into the next, with equal circles whose shapes change" width="640" height="380" loading="lazy" />
  </picture>
  <figcaption>Five rules in turn. The orange circles are equal circles on the globe.</figcaption>
</figure>

## The shape of the rule

Every projection here has the form

```
y = f(φ)
x = λ · g(φ)
```

with longitude λ and latitude φ in radians on a globe of radius 1. The function g says how long a parallel is drawn, as a share of the equator: 1 at the equator and less towards the pole. The function f says how high each parallel is. The projections differ in the choice of f and g.

## Sinusoidal: the honest parallels

```
x = λ cos φ
y = φ
```

A parallel at latitude φ really is shorter than the equator by the factor cos φ, so drawing it with that length is the most direct choice: every parallel is true to scale, and so is the central meridian. Because the width and the height of each small cell are both kept, so is area, which makes it an equal-area map. The price is shear. Far from the central meridian the meridians lean so much that shapes near the edges are badly slanted. The name comes from the shape of the meridians, which are sine curves.

## Mollweide: an ellipse that keeps areas

Karl Mollweide wanted the whole world in an ellipse twice as wide as it is tall, and areas kept. The ellipse is drawn with an angle θ chosen for each latitude:

```
2θ + sin 2θ = π sin φ
x = (2√2 / π) λ cos θ
y = √2 sin θ
```

The first equation is what makes the map equal-area; it comes from asking that the area of the map between the equator and each parallel match the area on the globe. It has no formula for θ, so it is solved by guessing and correcting, **Newton's method**. Take Seattle at 47.61°: the right-hand side is π sin φ = 2.3203. Start with 2θ = φ = 0.8310 and correct it by (2θ + sin 2θ − 2.3203) ÷ (1 + cos 2θ) each time:

| Step  | 2θ      | Error left           |
| ----- | ------- | -------------------- |
| Start | 0.83095 |                      |
| 1     | 1.27939 | 0.083                |
| 2     | 1.34392 | 0.002                |
| 3     | 1.34555 | 0.0000013            |
| 4     | 1.34556 | below 0.000000000001 |

So θ = 0.67278, and the point is at x = −1.5034 and y = 0.8813. Four steps are enough everywhere, and a computer does them for every point in a few microseconds.

## Equal Earth: a polynomial instead

Mollweide's ellipse is stiff and its poles are points. Bojan Šavrič, Tom Patterson and Bernhard Jenny published Equal Earth in 2018 to give an equal-area map that looks as pleasant as Robinson's. It uses an angle that is easy to compute and a polynomial fitted to keep the area true:

```
θ = asin(√3 / 2 · sin φ)
x = 2√3 · λ cos θ / (3 (9A₄θ⁸ + 7A₃θ⁶ + 3A₂θ² + A₁))
y = θ (A₄θ⁸ + A₃θ⁶ + A₂θ² + A₁)

A₁ = 1.340264   A₂ = −0.081106   A₃ = 0.000893   A₄ = 0.003796
```

Because there is no equation to iterate, it is as quick as the sinusoidal one. The poles are short lines rather than points, which is why it looks less pointed than Mollweide.

## Natural Earth: fitted to look right

Tom Patterson's Natural Earth (2007) makes no claim about area or shape. Its aim is a pleasing world. He drew it by eye in a program for designing projections, and Šavrič and colleagues later fitted polynomials in latitude to it, which are what is used today:

```
x = λ (0.8707 − 0.131979 φ² − 0.013791 φ⁴ + 0.003971 φ¹⁰ − 0.001529 φ¹²)
y = φ (1.007226 + 0.015085 φ² − 0.044475 φ⁶ + 0.028874 φ⁸ − 0.005916 φ¹⁰)
```

Nothing is exactly kept, and nothing is far wrong either.

## Robinson: a table instead of a formula

Arthur Robinson drew his projection in 1963 with no formula at all. He chose, by eye, how long each parallel should be and how far from the equator it should lie, every five degrees of latitude. The first rows of the table, as shares of the equator's length and of the pole's height:

| Latitude | Length of the parallel | Height |
| -------- | ---------------------- | ------ |
| 0°       | 1.0000                 | 0.0000 |
| 20°      | 0.9822                 | 0.2480 |
| 40°      | 0.9216                 | 0.4958 |
| 60°      | 0.7986                 | 0.7346 |
| 80°      | 0.6213                 | 0.9394 |
| 90°      | 0.5322                 | 1.0000 |

For a latitude in between, a smooth curve is fitted through the neighbouring rows. Seattle falls between the 45° and 50° rows, giving a length of 0.8818 and a height of 0.5888 of the pole's, which is x = −1.8827 and y = 0.9382 on a sphere of radius 1. National Geographic used Robinson's map from 1988 to 1998.

## Winkel tripel: the average of two maps

Oswald Winkel's 1921 idea was simply to **average two maps**: the equirectangular map, true to scale along a standard parallel of 50.46° (the latitude whose cosine is 2 ÷ π), and Aitoff's azimuthal map, which squeezes the whole globe into an ellipse. With α = arccos(cos φ cos(λ ÷ 2)):

```
x = ½ (λ cos 50.46° + 2 cos φ sin(λ / 2) / sinc α)
y = ½ (φ + sin φ / sinc α)        where sinc α = sin α / α
```

"Tripel" means threefold: it is a compromise between three errors, of area, direction and distance. National Geographic adopted it in 1998, and it has among the lowest overall distortion of the common world maps. Unlike the others here its meridians and parallels are all curved, and there is no simple way to go from a point on the map back to a longitude and latitude; that has to be solved by iteration too.

## Goode homolosine: cut the oceans

A map of a sphere cannot be both equal-area and free of shear. J. Paul Goode's 1923 answer was to stop trying to keep the world in one piece. Near the equator he used the sinusoidal map, which is fine there. Poleward of 40°44′ north and south, where it shears badly, he switched to the Mollweide map, which is fine there. Both keep areas, and they are joined at the latitude where their parallels are the same length. Then he cut the map along lines through the oceans, in lobes, so that each continent sits near the middle of a lobe where its shape is least distorted. It is an excellent map for land and a poor one for anything that crosses the sea.

## Seattle in each

Seattle is at longitude −122.33° and latitude 47.61°. In longitude it is 68% of the way from the middle of the map to the date line (122.33 ÷ 180). On an equirectangular map it would be drawn 68% of the way across. Every projection here draws the parallel through Seattle shorter than the equator, by its own amount (the function g above), so each puts Seattle nearer the middle. Positions are in units of the Earth's radius, and the last column says how far across the map each puts it, as a share of half the width of the equator.

| Projection    | x       | y      | Across |
| ------------- | ------- | ------ | ------ |
| Sinusoidal    | −1.4394 | 0.8310 | 46%    |
| Mollweide     | −1.5034 | 0.8813 | 53%    |
| Winkel tripel | −1.4538 | 0.8996 | 57%    |
| Equal Earth   | −1.5462 | 0.9033 | 57%    |
| Robinson      | −1.8827 | 0.9382 | 60%    |
| Natural Earth | −1.6514 | 0.8381 | 60%    |

The sinusoidal map squeezes the parallel exactly as it really is, by cos 47.61° = 0.674, so it puts Seattle 68% × 0.674 = 46% of the way across. Robinson and Natural Earth squeeze less, keeping the high latitudes wider and the map more rectangular.

## Choosing between them

| You need                                           | Use                                      |
| -------------------------------------------------- | ---------------------------------------- |
| Areas that compare fairly, in a good-looking world | Equal Earth                              |
| Areas, with a classic oval shape                   | Mollweide                                |
| A world that simply looks right                    | Natural Earth, Robinson or Winkel tripel |
| Land only, with every continent kept in shape      | Goode homolosine                         |

## The code

The formulas are in [formulas.ts](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.ts), and a [test](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.test.ts) checks them against d3: it caught a slip of mine in the Natural Earth polynomial. [A script](https://github.com/pramilk/map-showcase/blob/main/scripts/generate-projection-animations.mjs) draws the animation by blending the formulas of two projections point by point. Try them in the [map projection explorer](/map-projection-explorer/#p=equal-earth&vs=mollweide&tissot=1), and read about the other families: [cylindrical](/blog/how-cylindrical-map-projections-are-made/), [azimuthal](/blog/how-azimuthal-map-projections-are-made/) and [conic](/blog/how-conic-map-projections-are-made/). The overview is in [Map projections, and what each one distorts](/blog/map-projections/).
