---

title: How the day and night map works
description: Where the sun is overhead, why night has the shape it does on a flat map, how twilight is defined and how sunrise times are found.
published: 2026-11-30
group: tools
---

The [day and night map](/day-night-map/) shades the parts of the world where the sun is down, and gives the times of sunrise, sunset and twilight for any place.

## Where the sun is

At any moment there is one point on Earth with the sun straight overhead. Its **latitude** is the sun’s declination, which swings between 23.4° north in June and 23.4° south in December. Its **longitude** moves west through all 360° each day. Both follow from the date and time with the equations of the [NOAA solar calculator](https://gml.noaa.gov/grad/solcalc/calcdetails.html).

## Day, twilight, night

From that one point, the sun’s height anywhere else follows from the angle between the two places on the globe. Half the world has the sun above the horizon. Below it, the sky stays lit for a while, in three named steps:

![The sun below the horizon: civil twilight to 6 degrees, nautical to 12, astronomical to 18, then night](/blog-media/sun-twilight.svg)

Sunrise and sunset are counted when the sun’s centre is 0.833° below the horizon: the air bends its light upward, and the edge of the disc shows before the centre.

## Drawing night on a flat map

The edge of night is a circle on the globe. On a flat map it becomes a wave, and near a pole in summer or winter it stops being a simple curve. Rather than treat each case, the page measures and traces:

<step-through>
  <img src="/blog-media/sun-steps-1.svg" alt="The world is covered by a grid of sample points" />
  <img src="/blog-media/sun-steps-2.svg" alt="The sun's depth below the horizon is worked out at each point" />
  <img src="/blog-media/sun-steps-3.svg" alt="A line is traced where the depth crosses a threshold" />
  <img src="/blog-media/sun-steps-4.svg" alt="Four translucent shapes are laid over each other" />
</step-through>

1. Take a point every 2° of latitude and longitude, about 16,000 in all.
2. At each, work out how far below the horizon the sun is.
3. Trace **contours**, lines of equal depth, at 0.833°, 6°, 12° and 18°, with [d3-contour](https://d3js.org/d3-contour).
4. Draw the four areas translucent. Where they overlap, the shade deepens.

## Finding sunrise and sunset

For one place and day, the sun’s height is sampled every five minutes. Wherever it crosses the threshold between two samples, the moment is narrowed down by halving the interval until it is known to a second. This also gets polar day and night right: if the height never crosses, the sun does not set or does not rise. The same steps give first and last light, and moonrise and moonset.

## Time zones

Times are shown on the clocks of the place. Zone boundaries are not included, so the page uses the zone of a nearby city from a short built-in list, and otherwise a whole number of hours from the longitude. Your browser applies that zone’s daylight saving rules.

## Limits

Sunrise and sunset assume a flat horizon at sea level. Away from the poles they are good to about a minute for years from 1900 to 2100. The moon’s rise and set are good to a few minutes.

## The code

The source is open:

- [The sun’s position and day](https://github.com/pramilk/map-showcase/blob/main/src/shared/astro/solar.ts)
- [The moon](https://github.com/pramilk/map-showcase/blob/main/src/shared/astro/moon.ts)
- [Night shading](https://github.com/pramilk/map-showcase/blob/main/src/features/sun/domain/nightShading.ts)
- [Time zones](https://github.com/pramilk/map-showcase/blob/main/src/shared/time/timeZone.ts)
