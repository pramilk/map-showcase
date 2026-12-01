---

title: Map projections, and what each one distorts
description: Mercator, Web Mercator, equirectangular, Robinson, Mollweide, Equal Earth and Winkel tripel compared, with pictures of each.
published: 2026-11-30
group: maps
---

A globe cannot be flattened without stretching or tearing. A projection is the rule for doing it, and every rule gives something up: shape, area, distance or direction.

A place on the globe is named by two angles. **Latitude** says how far north or south of the equator it is, from −90° to 90°. **Longitude** says how far east or west of the line through Greenwich, from −180° to 180°. A projection turns each such pair into a position, x and y, on a flat sheet.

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

The [map projection explorer](/map-projection-explorer/) draws the world in 18 projections, two at a time if you like, with the same circles and a reading of the distortion wherever you point. Its [drawing and measuring code](https://github.com/pramilk/map-showcase/blob/main/src/shared/projections/mapProjections.ts) is open.
