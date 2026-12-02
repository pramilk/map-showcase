---

title: How the outline game works
description: Where the shapes of countries and US states come from, how each is drawn alone so that it is fair to guess, how a round and its wrong answers are made, and how a typed answer is judged.
published: 2026-12-01
group: tools
---

The [outline game](/guess-the-outline/) shows the shape of a country or a US state and asks you to name it. It is a game about maps, so it is worth being careful about what is on the card. Everything below is done in your browser.

## Where the shapes come from

The countries are Natural Earth's 1:110 million map, which is public domain. The states are the US Census Bureau's state boundaries, which are a work of the US government, as the `us-atlas` package carries them. Both are far more detailed than a silhouette needs, so each is **simplified**: the Douglas–Peucker method keeps the points that matter to the shape and drops those that lie within 0.03° (about 3 km) of the line between their neighbours. The 50 states come to about 5,800 points in 80 KB, and are loaded only when the game is opened.

A shape is a list of rings: for each part of a country, an outline, and then any holes. Tiny islets are dropped from the states (a silhouette of Rhode Island does not need every rock), but never from a country that is nothing but islands.

## Drawing a shape alone

The same country looks very different on different maps, and a map that makes it small or stretched makes the question unfair.

<figure>
  <img src="/blog-media/outline-fitting.webp" alt="Russia, Chile and Fiji on one map of the world, where they are small and stretched, and each drawn alone on a map centred on itself, where it fills the space" width="760" height="330" loading="lazy" />
  <figcaption>The same three countries drawn two ways. On the world map Russia is stretched sideways and Chile is a sliver. Drawn alone, each shows its own shape.</figcaption>
</figure>

Each shape is drawn on a map **centred on itself**. The map is a Lambert azimuthal equal-area projection (the [azimuthal family](/blog/how-azimuthal-map-projections-are-made/)), turned to put the middle of the country, found with `geoCentroid`, at the centre. Two things follow:

- A country near a pole, or one that crosses the date line like Fiji or Russia, is drawn whole and untorn, since on this map nothing is near the edge that matters.
- Areas are kept, so a shape is not swollen by where it happens to lie. The shape is then fitted to its box, so that Malta and Russia fill the card equally. The size of a country is not a clue; the shape is.

After you answer, a small map of the world (or of the United States, with Alaska and Hawaii in their insets) marks where the place is. That uses [two more projections](/blog/map-projections/): Natural Earth for the world and Albers USA for the states.

## Making a round

A round is ten places. Their pool depends on the level, and the level is only **size**, which is measured on the globe as an area in steradians, so that no map's stretching decides it:

| Level  | Countries asked about | States asked about |
| ------ | --------------------- | ------------------ |
| Easier | the 50 biggest        | the 20 biggest     |
| Medium | the 110 biggest       | the 35 biggest     |
| Harder | every one             | all 50             |

The ten are drawn at random from the pool, with a seeded generator (mulberry32), so a round can be made again from its seed, which is how the tests check it. The three wrong names for each question are other places from the _whole_ set, not only the pool, and never the same place, so exactly one choice is right.

Some places are left out, so that no question takes a side or is unfair: those whose status is disputed, territories, and the polar lands. Names are written out as a person would say them, not as Natural Earth abbreviates them: _Dem. Rep. Congo_ becomes _Democratic Republic of the Congo_.

## Judging a typed answer

A typed name is compared **plainly**: capitals, accents, apostrophes and a leading "the" do not matter, and spaces are collapsed. So ` UNITED   states`, `Cote d'Ivoire` and `the Netherlands` are right. A short list of alternatives is also accepted, such as USA, UK, Ivory Coast, Burma, Czech Republic and Holland. Half a name is not: _New_ is not _New Zealand_, and _Niger_ is not _Nigeria_.

## What is kept

Nothing is sent anywhere. Your best score at each level is kept in this browser, in local storage, and nowhere else.

## The code

The rules are in [outlineGame.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/outline/domain/outlineGame.ts), and its [tests](https://github.com/pramilk/map-showcase/blob/main/src/features/outline/domain/outlineGame.test.ts) cover the pools, the rounds, the spellings and the scores. The drawing is in [outlineDrawing.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/outline/domain/outlineDrawing.ts), the game in [OutlineWorkspace.tsx](https://github.com/pramilk/map-showcase/blob/main/src/features/outline/components/OutlineWorkspace.tsx), and the states are made by [a script](https://github.com/pramilk/map-showcase/blob/main/scripts/generate-us-states.mjs). The picture above is made by [another](https://github.com/pramilk/map-showcase/blob/main/scripts/generate-outline-figure.mjs). Play it: [Guess the outline](/guess-the-outline/).
