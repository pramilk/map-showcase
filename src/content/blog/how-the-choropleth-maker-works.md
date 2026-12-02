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

## Reading the table

Paste or open a table and the first job is to understand it. The reader:

- **Detects the delimiter** from the first line (comma, semicolon, tab or bar), so a spreadsheet pasted straight from Excel, which separates by tabs, works as well as a CSV file. It uses the same quoted-field rules as the [CSV article](/blog/csv-with-coordinates/) describes.
- **Decides whether there is a header**: the first row is a header when it has no numbers in it and the second row does.
- **Guesses the columns.** The country column is the one where the largest share of cells _is_ a country name and _is not_ a number (so a column of ISO numeric codes such as `840` is not mistaken for values); the value column is the first other column that is at least half numeric. You can change both.

### Reading a number

Numbers arrive as people write them: `1,234.5`, `12 %`, `$3.4`, `−7` (with a typographic minus), `n/a`. `parseValue` handles them with care: currency and percent signs are stripped; a comma is removed only when the digits fit the pattern of thousands (`1,234` and `12,345,678.9`, not `1,5`); a space between digit groups is removed; and for semicolon-separated tables, where a decimal comma is the norm, `1.234,5` and `67,8` are read the European way. Anything that is not clearly a number, after that, is not one: it is reported, not guessed. Empty cells, `n/a`, `null`, `-` and `..` mean "no value", which is different from an error.

## Matching countries

A name is compared ignoring case, accents and punctuation, against official names, common aliases and two- and three-letter ISO codes. So "USA", "United States", "United States of America" and "840" all find the same outline. The comparison is done through a normalised key, built once into an index of the 177 countries drawn, with their aliases (Burma and Myanmar, Czechia and Czech Republic, Ivory Coast and Côte d'Ivoire...). A lookup is a map lookup, not a search through every name, so a table of a few hundred rows is matched at once.

Rows are never dropped silently. After the join the page lists three kinds of trouble, each with its row number:

- rows whose country matched **nothing**, such as a misspelling or a region that is not a country;
- rows that matched but whose **value is not a number**;
- rows naming a country **already seen**: the first value is kept, since which of two to prefer is not for the tool to say.

## Grouping into classes

The eye can tell apart only a few shades, so values are usually cut into 3 to 9 **classes**. Where the cuts fall changes what the map seems to say:

![The same skewed values cut by equal intervals leave most countries in one class; quantiles spread them evenly](/blog-media/choropleth-classes.svg)

| Method                        | Where it cuts                                                                | Good for                 |
| ----------------------------- | ---------------------------------------------------------------------------- | ------------------------ |
| Quantiles                     | so each class has about the same number of countries                         | skewed data              |
| Natural breaks (Fisher–Jenks) | where the sorted values have gaps, keeping each class as uniform as possible | data with groups         |
| Equal intervals               | at equal steps from lowest to highest                                        | evenly spread data       |
| Continuous                    | nowhere: a smooth ramp                                                       | showing every difference |

### How each is computed

All work on the values **sorted** once.

- **Equal intervals**: the boundaries are `min + (max − min) · i / k`.
- **Quantiles**: the boundary `i/k` of the way through the sorted values, with linear interpolation between the two neighbouring values (the "type 7" definition used by R and by spreadsheets). Ten countries in two classes break at the median.
- **Natural breaks** use **Fisher–Jenks**, which is an optimisation: of every way of cutting the sorted list into k runs, find the one with the smallest total **within-class sum of squared deviations**, so each class is as uniform as it can be. Trying every way is hopeless, but the problem has a dynamic-programming solution. A table `variance[l][j]` holds the best cost of cutting the first `l` values into `j` classes; each entry is the best over the start of the last class, using running sums of the values and of their squares to get any class's variance in constant time (`Σx² − (Σx)²/n`). Filling the table costs about k·n² steps, which for a few hundred countries is instant, and the breaks are read back from a second table of where each best class began.
- **Continuous** has no classes at all: the colour is a position `(value − min) / (max − min)` along the palette.

Ties are handled: if the data has fewer distinct values than classes, duplicate boundaries are merged, so there may be fewer classes than asked for. A value is assigned to the class `[b_i, b_{i+1})`, the last being closed so the maximum is included.

## Colours

For values that run from low to high, one hue from light to dark. For values around a meaningful middle, such as change above and below zero, two hues that meet in a pale centre. The palettes are from [ColorBrewer](https://colorbrewer2.org/) by Cynthia Brewer (Apache 2.0), and viridis and magma (CC0). A palette is a handful of colour **stops**; the colour for a position is found by linear interpolation in RGB between the two stops either side. For sequential palettes the first, near-white stop is skipped, so that the lowest class is still visibly coloured and is not mistaken for "no data", which is grey. For k classes the colours are k evenly spaced samples along the palette; the legend labels each class with its boundaries, rounded to a number of decimals that depends on the span of the data (`1,410`, `3.4`, `0.012`, `1.4B`) so that neighbouring classes never print the same.

## Drawing the map

The map is SVG made from the country outlines (Natural Earth, simplified) by [d3-geo](https://d3js.org/d3-geo), one path per country, filled with its colour; each outline is clipped properly for the projection, so Russia and Fiji are drawn whole across the date line. The projection is yours to choose, and for choropleths an **equal-area** projection such as Equal Earth is the honest choice, since the area of a shaded country is part of the message; see the [projection articles](/blog/map-projections/). With Antarctica hidden the view box is cropped to the bounding boxes of the drawn countries, with a margin, so the map does not leave an empty band.

The download is a standalone SVG with literal colours, so it opens in any editor, or a PNG made by drawing that SVG on a canvas at twice the size, with the legend and the attribution on the picture.

## Traps

- **Totals instead of rates.** A map of total cases or total money is mostly a map of where people live.
- **Area is not importance.** Russia and Canada take a lot of ink; Singapore none. An equal-area projection such as Equal Earth at least does not exaggerate the north.
- **Grey is missing, not zero.** The legend says how many countries have no value.

## The code

The source is open:

- [Reading, matching, classes and colours](https://github.com/pramilk/map-showcase/blob/main/src/features/choropleth/domain/choropleth.ts)
- [Country names and codes](https://github.com/pramilk/map-showcase/blob/main/src/shared/world/countryCodes.ts)
