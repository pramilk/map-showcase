---

title: How the disputed borders map works
description: Why one border dataset cannot satisfy everyone, how Natural Earth records viewpoints, and how the map is recoloured.
published: 2026-11-30
group: tools
---

A world map has to colour every piece of land as somebody’s. Where that is disputed, any single choice takes a side. The [disputed borders map](/disputed-borders-map/) lets you switch between recorded viewpoints instead.

## The data

[Natural Earth](https://www.naturalearthdata.com/) is a public-domain map dataset. Alongside its countries it publishes the disputed areas as separate shapes, each with who holds it on the ground and, for a set of countries, which country their maps are recorded as assigning it to. This site adds a small number of corrections and neutral descriptions, all in one file.

## Switching viewpoint

<step-through>
  <img src="/blog-media/disputed-steps-1.svg" alt="Countries are drawn, with the disputed area as a separate shape between two of them" />
  <img src="/blog-media/disputed-steps-2.svg" alt="Control on the ground: the area takes the colour of the country that holds it" />
  <img src="/blog-media/disputed-steps-3.svg" alt="Another viewpoint: the same shape takes the other country's colour" />
  <img src="/blog-media/disputed-steps-4.svg" alt="Where a view gives it to no country, it is left white" />
</step-through>

Because each disputed area is its own shape, nothing has to be redrawn: only its colour changes. Its outline stays dashed in every view, so the dispute is never hidden.

## What a viewpoint is, and is not

It is what the dataset records, not an official government map. Countries’ positions have details that one shape and one colour cannot express, and positions change. The map says when its data was put together, and links to further reading, which is only fetched if you follow it.

## Care when publishing

Some countries have laws about how their borders may be shown. Check them before publishing a saved picture.

## The code

The source is open:

- [The viewpoints, corrections and descriptions](https://github.com/pramilk/map-showcase/blob/main/src/features/disputed/domain/disputedBorders.ts)
- [The map](https://github.com/pramilk/map-showcase/blob/main/src/features/disputed/components/DisputedMap.tsx)
