---

title: How the choropleth maker works, and how not to mislead with one
description: Matching country names, grouping values into classes four ways, choosing colours that read correctly, and common traps.
published: 2026-11-30
group: tools
---

A **choropleth** is a map whose areas are coloured by a number. The [choropleth maker](/choropleth-map-maker/) builds one from a table, in your browser.

<step-through>
  <img src="/blog-media/choropleth-steps-1.svg" alt="A table of countries and values" />
  <img src="/blog-media/choropleth-steps-2.svg" alt="Each row is matched to a country outline" />
  <img src="/blog-media/choropleth-steps-3.svg" alt="The values are sorted and cut into classes" />
  <img src="/blog-media/choropleth-steps-4.svg" alt="Each class gets a colour and the map is drawn" />
</step-through>

## Matching countries

A name is compared ignoring case, accents and punctuation, against official names, common aliases and two- and three-letter ISO codes. So “USA”, “United States” and “840” all find the same outline. Rows that match nothing are listed rather than silently dropped.

## Grouping into classes

The eye can tell apart only a few shades, so values are usually cut into 3 to 9 **classes**. Where the cuts fall changes what the map seems to say:

![The same skewed values cut by equal intervals leave most countries in one class; quantiles spread them evenly](/blog-media/choropleth-classes.svg)

| Method                        | Where it cuts                                                                | Good for                 |
| ----------------------------- | ---------------------------------------------------------------------------- | ------------------------ |
| Quantiles                     | so each class has about the same number of countries                         | skewed data              |
| Natural breaks (Fisher–Jenks) | where the sorted values have gaps, keeping each class as uniform as possible | data with groups         |
| Equal intervals               | at equal steps from lowest to highest                                        | evenly spread data       |
| Continuous                    | nowhere: a smooth ramp                                                       | showing every difference |

## Colours

For values that run from low to high, one hue from light to dark. For values around a meaningful middle, such as change above and below zero, two hues that meet in a pale centre. The palettes are from [ColorBrewer](https://colorbrewer2.org/) by Cynthia Brewer (Apache 2.0), and viridis and magma (CC0).

## Traps

- **Totals instead of rates.** A map of total cases or total money is mostly a map of where people live.
- **Area is not importance.** Russia and Canada take a lot of ink; Singapore none. An equal-area projection such as Equal Earth at least does not exaggerate the north.
- **Grey is missing, not zero.** The legend says how many countries have no value.

## The code

The source is open:

- [Reading, matching, classes and colours](https://github.com/pramilk/map-showcase/blob/main/src/features/choropleth/domain/choropleth.ts)
- [Country names and codes](https://github.com/pramilk/map-showcase/blob/main/src/shared/world/countryCodes.ts)
