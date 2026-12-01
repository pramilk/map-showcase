---

title: Map projections, and what each one distorts
description: What a projection is, how all 18 in the explorer are made from the same longitude and latitude, and Mercator, equirectangular, Robinson, Mollweide, Equal Earth and Winkel tripel compared, with pictures of each.
published: 2026-11-30
group: projections
order: 1
---

A globe cannot be flattened without stretching or tearing. A projection is the rule for doing it, and every rule gives something up: shape, area, distance or direction.

A place on the globe is named by two angles. **Latitude** says how far north or south of the equator it is, from −90° to 90°. **Longitude** says how far east or west of the line through Greenwich, from −180° to 180°. A projection turns each such pair into a position, x and y, on a flat sheet.

## How a projection is made

Every projection starts from the same two numbers: **WGS 84 longitude and latitude**. WGS 84 is the agreed model of the Earth's shape that GPS uses, so these are the degrees your phone reports, and the ones in GeoJSON files and on this site. The formulas in these articles treat the Earth as a sphere of radius 1, which is accurate enough for world maps; national survey grids use a slightly flattened ellipsoid instead.

Most projections can be pictured as wrapping a surface around the globe and carrying each point onto it, then unrolling the surface flat. Three surfaces do almost all the work.

<figure>
  <img src="/blog-media/projection-surfaces.svg" alt="A sphere inside a cylinder touching it along the equator, a cone touching it along a parallel, and a flat plane touching it at one point" width="760" height="230" loading="lazy" />
  <figcaption>The three surfaces. Where each touches the globe, the map is true; the further from that line or point, the more it is stretched.</figcaption>
</figure>

A **cylinder** gives a rectangular grid, with meridians as parallel vertical lines. A **cone** gives meridians that fan out from a point and parallels that are arcs of circles. A **plane** gives a picture of the globe as seen from one point. Some projections are not made by any real surface: they are formulas chosen to give a map with the properties wanted. Each article below explains one family, with the formula for each projection, a worked example for Seattle, and an animation of one rule turning into another.

| Projection                   | How it is made                                                                | Family article                                                 |
| ---------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Equirectangular              | x = longitude, y = latitude                                                   | [Cylindrical](/blog/how-cylindrical-map-projections-are-made/) |
| Mercator                     | y = ln tan(45° + latitude ÷ 2), so that angles are kept                       | [Cylindrical](/blog/how-cylindrical-map-projections-are-made/) |
| Gall–Peters                  | a cylinder that cuts the globe at 45°, so that areas are kept                 | [Cylindrical](/blog/how-cylindrical-map-projections-are-made/) |
| Transverse Mercator          | Mercator turned on its side, true along a meridian                            | [Cylindrical](/blog/how-cylindrical-map-projections-are-made/) |
| Sinusoidal                   | x = longitude × cos latitude, y = latitude                                    | [World maps](/blog/how-world-map-projections-are-made/)        |
| Mollweide                    | an ellipse; an angle that keeps areas is found by iteration                   | [World maps](/blog/how-world-map-projections-are-made/)        |
| Equal Earth                  | a polynomial in an angle that keeps areas                                     | [World maps](/blog/how-world-map-projections-are-made/)        |
| Natural Earth                | polynomials fitted so that the world looks right                              | [World maps](/blog/how-world-map-projections-are-made/)        |
| Robinson                     | a table of lengths and heights, one row every 5°                              | [World maps](/blog/how-world-map-projections-are-made/)        |
| Goode homolosine             | sinusoidal near the equator, Mollweide near the poles, cut through the oceans | [World maps](/blog/how-world-map-projections-are-made/)        |
| Winkel tripel                | the average of the equirectangular and Aitoff maps                            | [World maps](/blog/how-world-map-projections-are-made/)        |
| Orthographic                 | seen from infinitely far away                                                 | [Azimuthal](/blog/how-azimuthal-map-projections-are-made/)     |
| Stereographic                | seen from the far side of the Earth                                           | [Azimuthal](/blog/how-azimuthal-map-projections-are-made/)     |
| Gnomonic                     | seen from the centre of the Earth                                             | [Azimuthal](/blog/how-azimuthal-map-projections-are-made/)     |
| Azimuthal equidistant        | distance from the centre is the true distance                                 | [Azimuthal](/blog/how-azimuthal-map-projections-are-made/)     |
| Lambert azimuthal equal-area | distance from the centre is the straight-line distance through the Earth      | [Azimuthal](/blog/how-azimuthal-map-projections-are-made/)     |
| Lambert conformal conic      | a cone, with parallels spaced to keep angles                                  | [Conic](/blog/how-conic-map-projections-are-made/)             |
| Albers equal-area conic      | a cone, with parallels spaced to keep areas                                   | [Conic](/blog/how-conic-map-projections-are-made/)             |

## Mercator (1569)

Mercator keeps angles, so a line of constant compass bearing is straight and small shapes look right. The cost is size: areas grow enormously toward the poles. Greenland looks about as big as Africa, which is really about fourteen times larger.

<figure>
  <img src="/blog-media/mercator.webp" alt="World map in the Mercator projection" width="960" height="960" fetchpriority="high" />
  <figcaption>Image: Strebe, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Mercator_projection_Square.JPG">Wikimedia Commons</a>.</figcaption>
</figure>

Draw equal circles on the globe and this is what they become. Round shows that shapes survive; growing shows that areas do not.

<figure>
  <img src="/blog-media/tissot-mercator.webp" alt="Mercator map with circles that grow larger toward the poles" width="960" height="960" loading="lazy" />
  <figcaption>Tissot’s indicatrices. Image: Justin Kunimune, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Mercator_with_Tissot%27s_Indicatrices_of_Distortion.svg">Wikimedia Commons</a>.</figcaption>
</figure>

## Web Mercator

Online maps use a spherical version of Mercator, cut off at 85.05° so that the world is a square that [tiles](/blog/what-is-pmtiles/) divide neatly. With longitude λ and latitude φ in degrees and radians:

```
x = (λ + 180) / 360
y = (1 - ln(tan φ + 1 / cos φ) / π) / 2
tile column = floor(x * 2^zoom)
tile row    = floor(y * 2^zoom)
```

## Equirectangular

Longitude and latitude are used directly as x and y. It is trivial to compute, which makes it common for global datasets, but it preserves neither shape nor area.

<figure>
  <img src="/blog-media/equirectangular.webp" alt="World map in the equirectangular projection" width="960" height="483" loading="lazy" />
  <figcaption>Image: Strebe, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Equirectangular_projection_SW.webp">Wikimedia Commons</a>.</figcaption>
</figure>

## Robinson (1963)

A compromise drawn to look right: nothing is exactly preserved and nothing is badly wrong. National Geographic used it from 1988 to 1998.

<figure>
  <img src="/blog-media/robinson.webp" alt="World map in the Robinson projection" width="960" height="490" loading="lazy" />
  <figcaption>Image: Strebe, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Robinson_projection_SW.webp">Wikimedia Commons</a>.</figcaption>
</figure>

## Winkel tripel (1921)

Another compromise, which balances errors in area, direction and distance. National Geographic adopted it in 1998.

<figure>
  <img src="/blog-media/winkel-tripel.webp" alt="World map in the Winkel tripel projection" width="960" height="589" loading="lazy" />
  <figcaption>Image: Strebe, public domain, via <a href="https://commons.wikimedia.org/wiki/File:Winkel_triple_projection_SW.webp">Wikimedia Commons</a>.</figcaption>
</figure>

## Mollweide (1805)

An ellipse-shaped world that keeps areas true, at the price of sheared shapes near the edges.

<figure>
  <img src="/blog-media/mollweide.webp" alt="World map in the Mollweide projection" width="960" height="483" loading="lazy" />
  <figcaption>Image: Strebe, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Mollweide_projection_SW.webp">Wikimedia Commons</a>.</figcaption>
</figure>

## Equal Earth (2018)

A recent equal-area design by Šavrič, Patterson and Jenny, made to look as pleasant as Robinson while keeping areas honest. A good default for world maps of data.

<figure>
  <img src="/blog-media/equal-earth.webp" alt="World map in the Equal Earth projection" width="960" height="470" loading="lazy" />
  <figcaption>Image: Strebe, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Equal_Earth_projection_SW.webp">Wikimedia Commons</a>.</figcaption>
</figure>

## Which to use

| Need                       | Projection                |
| -------------------------- | ------------------------- |
| Pan and zoom street maps   | Web Mercator              |
| Compare sizes or densities | Equal Earth or Mollweide  |
| A general world map        | Winkel tripel or Robinson |
| Exchange global grids      | Equirectangular           |

## Try them

The [map projection explorer](/map-projection-explorer/) draws the world in 18 projections, two at a time if you like, with the same circles and a reading of the distortion wherever you point. Its [drawing and measuring code](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/mapProjections.ts) is open, and so are the [plain formulas](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.ts) the articles use, which a [test](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/formulas.test.ts) checks against the maths the explorer draws with.
