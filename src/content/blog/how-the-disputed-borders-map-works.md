---

title: How the disputed borders map works
description: Why one border dataset cannot satisfy everyone, how Natural Earth records national viewpoints, how a viewpoint is resolved to a colour, how the data is corrected and simplified, and how the map and its downloads are drawn.
published: 2026-11-30
group: tools
---

A world map has to colour every piece of land as somebody’s. Where that is disputed, any single choice takes a side. The [disputed borders map](/disputed-borders-map/) lets you switch between recorded viewpoints instead. This article explains where the data comes from, how a viewpoint becomes a colour, what is corrected by hand, and how the map is drawn.

## The data

[Natural Earth](https://www.naturalearthdata.com/) is a public-domain map dataset. Two of its layers are used:

- **Countries**, at 1:50 million scale (Antarctica left out), with a `MAPCOLOR9` number from 1 to 9 chosen so that neighbouring countries differ. The site keeps that number as the country's fill colour, which is the classic nine-colour map and means no two bordering countries share a colour.
- **Disputed areas**, at 1:10 million scale: 99 shapes, each with a name, a type (`Disputed`, `Indeterminate`, `Breakaway`, `Lease`, `Overlay`), a free-text note such as "Admin. by India; Claimed by Pakistan", the three-letter code of the country that holds it on the ground (`ADM0_A3`), and a set of **viewpoints**.

A viewpoint is Natural Earth's way of recording that different countries draw the same land differently. For each disputed area it lists the countries whose own maps assign it to somebody else, as pairs such as `"PK": "PAK"` (a Pakistani map shows Jammu and Kashmir as Pakistani). Where a country is not listed, its map agrees with the situation on the ground. The 31 viewpoints on the site are those Natural Earth provides.

Both are converted to TypeScript modules by a script, as arrays of flat `[lon, lat, lon, lat, ...]` rings. Coordinates are rounded and the outlines simplified, so the whole bundle stays small enough to load only when the page is opened, with a dynamic `import()`.

## Resolving a viewpoint to a colour

A viewpoint is applied by one small function. Given an area and a viewpoint code it:

1. looks up the code in the area's viewpoint table, and falls back to the holder on the ground if it has no entry (the empty code, "control on the ground", always takes the holder);
2. maps a few territories that are drawn as part of a country to that country (`GIB` to `GBR`, `UMI` to `USA`);
3. finds that country among the country outlines; if it is there, the area takes its colour number and its name is the label;
4. if not, and the view is the ground, uses a descriptive holder name for the cases that are not countries (a UN buffer zone, a leased base, a self-governing area);
5. otherwise reports "No single country", and the area is drawn without a country's colour.

Because each disputed area is its own shape on top of the countries, **nothing is redrawn when the viewpoint changes**: the colours of the area shapes are recomputed and that is all. Their outlines stay dashed in every view, so the dispute is never hidden.

<step-through>
  <img src="/blog-media/disputed-steps-1.svg" alt="Countries are drawn, with the disputed area as a separate shape between two of them" />
  <img src="/blog-media/disputed-steps-2.svg" alt="Control on the ground: the area takes the colour of the country that holds it" />
  <img src="/blog-media/disputed-steps-3.svg" alt="Another viewpoint: the same shape takes the other country's colour" />
  <img src="/blog-media/disputed-steps-4.svg" alt="Where a view gives it to no country, it is left white" />
</step-through>

For the list in the panel, the same function is asked once for each of the 31 viewpoints, and the answers are **grouped by answer**: "Shown as Pakistan by: Pakistan, Turkey" and "Shown as India by: the rest". The groups are ordered by how many viewpoints give each answer, then by name.

### Draw as one map

The "draw as one map" option removes the border between an area and the country it is shown as part of. It paints in a particular order: first each area is outlined, then the countries it belongs to are painted again over that outline, then the area's own fill. The line between an area and its country is covered from both sides, and a border is left only where the area meets somebody else. The set of countries involved is computed from the viewpoint's assignments, so each repainted country is painted once.

## What is corrected by hand

The dataset lags events, and some entries are missing notes. Rather than editing the generated files, the corrections are in one reviewable module, [disputedBorders.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/disputed/domain/disputedBorders.ts), as five small tables:

- **Omitted areas**: three that have ended or settled (Artsakh, Hans Island) or that no viewpoint draws differently (a claim on a whole state).
- **Names**: some are made clearer, such as the two parts of Western Sahara, labelled by who holds each.
- **Notes**: neutral wording replaces missing or stale descriptions, in the form "who holds it, who claims it". Each says what it is, with dates, and none says who is right.
- **Viewpoint fixes** newer than the data, such as the United States (2020) and Israel (2023) recognising Moroccan sovereignty over Western Sahara.
- **Annexed areas**: the data draws two areas of eastern Ukraine as self-governing republics; Russia holds them and declared their annexation in 2022, so the holder is Russia, its viewpoint shows them as Russian and the others as Ukrainian.

Notes that the data does give are tidied (abbreviations spelled out) by a few regular expressions, and each area is put in one of four categories from its type and wording: held by one and claimed by another, self-governing, unclear or shared, or leases and buffer zones.

## Drawing the map

The map is SVG, not a tiled map: a whole-world view with country outlines needs no tiles and no street detail, and an SVG can be saved as a picture. Longitude and latitude are projected with the Web Mercator formula, `y = ln(tan(π/4 + φ/2))`, scaled so that one unit is one degree of longitude (so the world is 360 units wide). Latitude is clamped to ±85.05°, where the formula would otherwise run to infinity, and the view is cut off at 78° north and 58° south to leave out the polar ice. Each ring becomes an `M … L … Z` path with coordinates rounded to three decimals.

Panning and zooming change only the SVG `viewBox`; the shapes never change. Wheel, drag and keyboard handlers are shared with the other drawn maps of the site. Jumping to an area frames its bounding box with at least four degrees of room, so a small island keeps its surroundings and its neighbours.

## Downloads

The picture download writes the current view as a standalone SVG, with literal colours and stroke widths scaled by the view so that lines look the same however far you have zoomed, a caption and the short disclaimer printed on the picture. The list can also be saved as CSV (RFC 4180 quoting), with columns for the situation on the ground and for the chosen viewpoint, links for further reading, and the disclaimer on the last row so that the first row stays the column names.

## What a viewpoint is, and is not

It is what the dataset records, not an official government map. A country's position has details that one shape and one colour cannot express, and positions change. The map says when its data was put together (the date is a constant, changed whenever the data or corrections change), carries a disclaimer on the page and on everything downloaded, and links to further reading for each area, which is only fetched if you follow it. Nothing about the area you pick is sent anywhere.

## Care when publishing

Some countries have laws about how their borders may be shown. Check them before publishing a saved picture.

## The code

The source is open:

- [The viewpoints, corrections and descriptions](https://github.com/pramilk/map-showcase/blob/main/src/features/disputed/domain/disputedBorders.ts), with [tests](https://github.com/pramilk/map-showcase/blob/main/src/features/disputed/domain/disputedBorders.test.ts)
- [The projection](https://github.com/pramilk/map-showcase/blob/main/src/features/disputed/domain/mercatorUnits.ts)
- [The map](https://github.com/pramilk/map-showcase/blob/main/src/features/disputed/components/DisputedMap.tsx)
