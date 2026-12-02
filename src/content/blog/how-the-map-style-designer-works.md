---

title: How the map style designer works
description: What a MapLibre style is, how a click finds the layers that drew a spot, how a small design is laid over a base style, how zoom-dependent sizes are scaled, and how label contrast is measured.
published: 2026-12-01
group: tools
---

The [map style designer](/map-style-designer/) lets you restyle a live map by clicking it. Behind it is one idea: a map is not a picture but a **recipe**, and a restyle is a change to the recipe. This article explains the recipe, how a click is turned into controls, and the parts that were harder than they look.

## A map is data and a style

The street map is made of **vector tiles**: small files, one for each square of the world at each zoom level, that hold shapes (a lake's outline, a road's centre line, a place's name and position) rather than pixels. The tiles come from OpenFreeMap, as OpenStreetMap data cut to the OpenMapTiles schema. The schema groups shapes into **source layers**: `water`, `waterway`, `landcover`, `landuse`, `park`, `building`, `transportation`, `transportation_name`, `boundary`, `place`, `poi` and a few others.

A **style** says how to draw them. It is a JSON document, defined by the MapLibre Style Specification, with these parts:

- `sources`: where the data is (here, one vector source and one raster of shaded relief);
- `glyphs` and `sprite`: where fonts and icons are fetched from;
- `layers`: an ordered list, drawn first to last. Each layer names a `source-layer`, a `type` (`background`, `fill`, `line`, `symbol`, `fill-extrusion`, `raster`...), a `filter` that picks which shapes, and two property groups: `paint` (colours, widths, opacity) and `layout` (visibility, text size, placement).

The four starting styles (Bright, Positron, Fiord and Liberty) are 48 to 119 layers each. Everything the designer does is a change to those lists. No tile is redrawn by the designer; the map's own renderer does that, in WebGL, from the new recipe.

## What was clicked

A click gives a position on the screen. MapLibre can answer "what did you draw here?" with `queryRenderedFeatures`, which looks at what the GPU drew and reports the features, each with the style layer that drew it. The designer asks it about a small box, 4 pixels each way, as a finger or a pointer is not exact and a road is a thin line.

The answer is one entry for every layer at that spot: a road may be drawn by a casing layer, a fill layer and a tunnel layer; a park by a fill and an outline. The result is turned into a list, top first, with each feature's name where it has one (`name:latin`, then `name_en`, then `name`). The ground itself, the `background` layer, is not a feature and is never returned by the query, so it is always added last. A click on empty land then still offers the land's colour.

## The design

The editable state is small on purpose, because it goes in the page address:

- a **base** (Bright, Positron, Fiord or Liberty);
- **group colours**: one colour each for land, water, parks, buildings, roads, borders and names;
- **hidden groups**: a list;
- **layer edits**: for any layer id, a colour, an opacity, a size multiplier, an outline colour, or hidden;
- a **name size** multiplier and a **name density**.

The designed style is not stored; it is computed: `applyDesign(base, design)` copies the base and lays the design over it. The base is never changed, so "Start again" is just an empty design. The order in which things are laid down decides which wins:

1. group colours, then
2. the group's halo correction, then
3. per-layer edits, then
4. size and density, then
5. visibility.

So an edit to one road layer beats "all roads", and hiding beats everything.

### Which group is a layer in?

Each layer is put in a group from its source layer and name: `water` and `waterway` are water; `park` is parks; `landcover` and `landuse` are parks if the layer's name says wood, grass, park, pitch or cemetery, and land otherwise; `building` is buildings; `transportation` and `aeroway` are roads; `boundary` is borders. Symbol layers (those that draw text and icons) go by their source layer: `place` for place names, `transportation_name` for road names, `water_name` for water names, and everything else is a point of interest. The rules are in one function, and its test lists a layer of each kind.

### Painting a group

A group colour sets the main colour of each layer in it: `fill-color` for a fill, `line-color` for a line, `text-color` for a name. Three details make the result look designed and not merely recoloured:

- **Casings.** A road is drawn twice, a wider, darker line (the casing) under a narrower one. If both took the same colour the road would lose its edge, so casings get the group colour moved 28% towards black.
- **Outlines.** Fills often have a pale `fill-outline-color`; when a park is repainted, the old outline would show as a pale ring, so it is removed.
- **Halos.** Names carry a halo, a few pixels of outline in the background's colour that keeps text readable over lines. A dark map with the old white halos is a glare of white fringes, so when the names are recoloured their halo is set to the colour behind them: the water colour for water names, the land colour for the rest.

### Scaling a size that changes with zoom

A line's width and a name's size are rarely a number. They are expressions of the zoom level: "8 pixels at zoom 12, 24 at zoom 18". To make labels 50% bigger it is tempting to wrap the size in a multiplication, but the style rules forbid it: the `zoom` expression may only appear as the input of a top-level `step` or `interpolate`. So `scaleSize` walks the expression instead. For `["interpolate", ["linear"], ["zoom"], z1, v1, z2, v2...]` it multiplies the output values `v1, v2...` and leaves the stops `z1, z2...`. For `["step", ["zoom"], v0, z1, v1...]` it scales the outputs, including the first. Older "function" syntax (`{stops: [[z, v]...]}`) is handled the same way. A plain number is multiplied; any other expression that does not use the zoom is wrapped in `["*", k, expression]`; one that does is left alone, as it cannot be scaled safely. Tests give an example of each.

### Fewer names, more names

The density slider changes `text-padding`, the space the label placement keeps clear round a name. MapLibre places names in priority order and drops those that would collide, so more padding means fewer names. The slider's middle position leaves the style as it was; each end adds or removes up to 12 pixels, and never goes below zero.

## Giving the map the result

Rebuilding the whole style at every slider movement would make the map flash, reload sprites and throw away tiles. MapLibre's `setStyle(style, { diff: true })` compares the new style to the current one and applies only the differences, as individual `setPaintProperty` and `setLayoutProperty` calls. The designer uses it for every change but a change of base, which has many layers different and is loaded afresh.

## The label contrast check

Readable text needs contrast. The WCAG definition: each colour channel is converted from sRGB to linear light, the **relative luminance** is `0.2126 R + 0.7152 G + 0.0722 B`, and the contrast ratio of two colours is `(L1 + 0.05) / (L2 + 0.05)`, with L1 the lighter. It runs from 1 (the same) to 21 (black on white), and 4.5 is the level for text of ordinary size. A known pair checks the code: `#767676` on white is 4.54, the least grey that passes.

For each visible name layer the check works out what is behind the text. If the name has a halo that is mostly opaque and more than a pixel wide, the halo is the background (laid over the land or water, in case it is translucent). If it has none, the background is the land colour, or the water colour for water names. The ratio is then the text colour, laid over that, against it. Colours in a style are written as hex, `rgb()`, `hsl()` or with an alpha, so they are parsed by a small function that understands all of them and returns `null` for anything else, such as a data-driven expression, which is skipped. Where a colour is an expression the first colour in it is used, which is a guess; the report says "kinds of name", not "every name on the map", for that reason.

"Fix" sets the name's colour to near-black or white, whichever has the higher contrast with its background. That nearly always passes, though it is a blunt repair and the sliders are there for a better one.

## The page address

The design is JSON of a few hundred bytes, written in base64url (the URL-safe base64, with no padding) in the `d` parameter of the fragment, with `from` for the base and `map` for the view. Short keys keep it short: `g` for group colours, `x` for hidden groups, `e` for edits with `c`, `h`, `o`, `s` for colour, halo, opacity and scale. Reading is defensive: whatever is not understood (a colour that is not `#rrggbb`, a group that does not exist, a number out of range) is dropped, not trusted, so a hand-edited or damaged address cannot break the page. The fragment is never sent to a server.

A style you open from a file is too large to carry, so it is held in memory only, and the page says so.

## Download and open

"Download style" writes the designed style as it is given to the map, a complete MapLibre style that any MapLibre GL JS, MapLibre Native or compatible renderer can load. It still points at OpenFreeMap's tiles, fonts and sprites, whose terms are those of that service, and still needs the OpenStreetMap credit on any map that uses it. "Open a style file" checks only that the file is JSON with `"version": 8`, a `sources` object and a `layers` array, and refuses with the reason otherwise; it is read in your browser and goes nowhere.

## What it does not do

It does not edit filters, so it cannot hide only one class of road. It does not add data, fonts or icons. A colour that is an expression of the data (such as a colour for each road class) becomes a flat colour when edited. And it does not change the tiles: a name that is not in the data cannot be drawn.

## The code

The rules are in [styleModel.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/styledesigner/domain/styleModel.ts) (groups, `applyDesign`, `scaleSize`), [colors.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/styledesigner/domain/colors.ts) (colour parsing and contrast) and [contrast.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/styledesigner/domain/contrast.ts), each with a [test](https://github.com/pramilk/map-showcase/blob/main/src/features/styledesigner/domain/styleModel.test.ts). The address is in [designState.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/styledesigner/domain/designState.ts). The click and the style are given to the map by two methods of the map layer, `featuresAt` and `setStyleSpec`, in [MapLibreSurface.ts](https://github.com/pramilk/map-showcase/blob/main/src/shared/map/MapLibreSurface.ts). The page is [StyleDesignerWorkspace.tsx](https://github.com/pramilk/map-showcase/blob/main/src/features/styledesigner/components/StyleDesignerWorkspace.tsx). Try it: [Map style designer](/map-style-designer/).
