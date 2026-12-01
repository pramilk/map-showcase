---

title: How the eclipse map works
description: Why eclipses happen, how the moon’s shadow is placed on the Earth, and how the zones, the path of totality and local times are found.
published: 2026-11-30
group: tools
---

The [eclipse map](/eclipse-map/) shows where an eclipse can be seen and when, for the years 1950 to 2100.

## Why they happen

![In a solar eclipse the moon passes between the sun and the Earth; in a lunar eclipse the Earth passes between the sun and the moon](/blog-media/eclipse-geometry.svg)

An eclipse of the **sun** happens when the moon passes in front of it. The moon’s shadow is small, so only part of the Earth sees it. An eclipse of the **moon** happens when the moon passes through the Earth’s shadow, and everyone who can see the moon at that time sees the same thing.

The sun is about 400 times wider than the moon and about 400 times further away, so the two look almost the same size. When the moon is a little further than usual it cannot cover the whole disc, and the eclipse is **annular**: a ring remains.

## Where the sun and moon are

Their positions at any instant come from [Astronomy Engine](https://github.com/cosinekitty/astronomy), a library that also finds when eclipses occur. From those positions the rest is geometry.

## The zones of a solar eclipse

<step-through>
  <img src="/blog-media/eclipse-steps-1.svg" alt="Sample places all over the Earth" />
  <img src="/blog-media/eclipse-steps-2.svg" alt="At each moment, how much of the sun the moon covers at each place" />
  <img src="/blog-media/eclipse-steps-3.svg" alt="Keep the greatest share seen with the sun up" />
  <img src="/blog-media/eclipse-steps-4.svg" alt="Trace the areas above each share" />
</step-through>

1. Take a place every 2° of latitude and longitude.
2. Every six minutes through the eclipse, work out from each place how far apart the sun and moon look, and so what fraction of the sun’s disc is covered.
3. Keep each place’s greatest value while the sun is above its horizon.
4. Trace the areas where it reaches 0%, 20%, 40%, 60% and 80%, and draw them translucent over each other.

## The path of totality

The line from the sun through the centre of the moon, extended to the Earth, marks where the eclipse is central. Following it every few minutes gives the **centre line**. At each step the width of the full shadow gives a point to the north and one to the south; joining them makes the orange band.

## Your place

For the place you choose, the same geometry is solved for that point alone, to find when the moon first touches the sun, when the cover is greatest and when it ends, and the sun’s height at each. The small picture draws the two discs as they would appear.

## Eclipses of the moon

The times are the same everywhere. What differs is whether the moon is up, so the map shades where it is above the horizon for part of the eclipse, and more darkly where it is up for all of it.

## Limits

- Times are good to about a minute, and path edges to a few kilometres. The moon’s mountains and valleys are not modelled.
- A flat horizon at sea level is assumed.
- The 2° grid makes the zone edges smooth rather than exact.
- Clock times use the time zone of a nearby listed city.

## The code

The source is open:

- [Solar eclipses](https://github.com/pramilk/map-showcase/blob/main/src/features/eclipse/domain/eclipse.ts)
- [Lunar eclipses](https://github.com/pramilk/map-showcase/blob/main/src/features/eclipse/domain/lunarEclipse.ts)
- [The map shapes](https://github.com/pramilk/map-showcase/blob/main/src/features/eclipse/domain/eclipseShapes.ts)
