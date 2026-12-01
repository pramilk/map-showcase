---

title: How the elevation tool works
description: Where the heights come from, how a height is encoded in a PNG picture, how the profile is sampled and how climb is counted.
published: 2026-11-30
group: tools
---

The [elevation profile tool](/elevation-profile/) gives the height of a place, or the heights along a path with the total climb.

A **profile** is a side view of a journey: distance along the bottom, height up the side. Making one takes four steps:

<step-through>
  <img src="/blog-media/elevation-steps-1.svg" alt="The path between your points, over the terrain" />
  <img src="/blog-media/elevation-steps-2.svg" alt="Places spread evenly along the path" />
  <img src="/blog-media/elevation-steps-3.svg" alt="The height read at each place makes the profile" />
  <img src="/blog-media/elevation-steps-4.svg" alt="Climb adds up the rises, ignoring changes under 3 metres" />
</step-through>

## The data

[AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) is an open dataset assembled from public elevation sources. It is cut into the same kind of tiles as a web map, 256 by 256 pixels each.

## A height inside a picture

Each tile is an ordinary PNG, but the colour of a pixel is a number, in an encoding called _Terrarium_:

```
metres = red * 256 + green + blue / 256 - 32768
```

PNG compresses without loss, so the numbers arrive exactly. The browser decodes the picture onto a canvas it never shows, with colour management switched off, because adjusting the colours would change the heights.

![Worked example: red 131, green 232 and blue 0 give 131 times 256 plus 232, minus 32768, which is 1000 metres](/blog-media/elevation-pixel.svg)

## A real tile

This is one tile exactly as the browser receives it, over Mount Rainier (zoom 11, column 331, row 721). It looks like noise, because the green channel starts again every 256 metres and the blue channel holds fractions of a metre. Point at it to read the numbers:

<terrain-sample>
  <img src="/blog-media/data/terrain-11-331-721.png" alt="A terrain tile over Mount Rainier: bands of green, orange and pink that encode heights" width="512" height="512" loading="lazy" style="width:100%;max-width:32rem;height:auto;image-rendering:pixelated;border-radius:12px" />
</terrain-sample>

The same 65,536 numbers drawn as heights, lighter being higher, with shading added. They run from 1,161 m to 4,388 m, and one pixel covers about 52 m of ground:

<img src="/blog-media/terrain-sample-shaded.webp" alt="The heights from the tile drawn as a shaded relief of Mount Rainier and its glaciers" width="512" height="512" loading="lazy" style="width:100%;max-width:32rem;height:auto;border-radius:12px" />

Terrain data: [AWS Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), in the US from the USGS 3D Elevation Program and SRTM, courtesy of the U.S. Geological Survey.

## Which detail level

Finer tiles cost more downloads. The tool picks a zoom level at which the path crosses about a dozen tiles: down to zoom 13 for short paths, about 10 metres per pixel, and coarser for long ones.

## Sampling the path

1. The path is either a straight line between your points, or the [route by road](/blog/how-the-distance-tool-works/) for Walk, Bike or Drive.
2. About 200 places are spread evenly along it.
3. Each height is blended from the four nearest pixels (bilinear interpolation), so the profile has no steps.

## Counting climb

Adding every tiny rise would count noise in the data as climbing. A change only counts once it reaches 3 metres from the last counted height. A long gentle slope still adds up.

## The chart and the popup

The chart is drawn as plain SVG. Pointing at it, or at the route on the map, shows the distance, time, height and climb up to that place.

## How accurate it is

In spot checks the summit of Mount Rainier read 14,408 ft against a published 14,411 ft, and the Colorado State Capitol in Denver read 5,278 ft. Expect errors of several metres, more in forests and steep ground. Bridges and tunnels are not represented, and the sea shows its floor as a negative height.

## The code

The source is open:

- [Choosing where to sample](https://github.com/pramilk/map-showcase/blob/main/src/features/elevation/domain/samplePath.ts)
- [Reading heights from tiles](https://github.com/pramilk/map-showcase/blob/main/src/features/elevation/services/TerrariumElevationSource.ts)
- [Decoding a pixel](https://github.com/pramilk/map-showcase/blob/main/src/shared/terrain/terrarium.ts)
- [Counting climb and descent](https://github.com/pramilk/map-showcase/blob/main/src/features/elevation/domain/profileStats.ts)
