---

title: How the map jigsaw works
description: How a picture of the map is taken and cut into pieces whose tabs fit their neighbours exactly, how pieces snap and join into groups, and how the table stays fast with five hundred of them.
published: 2026-12-01
group: tools
---

The [map jigsaw](/map-jigsaw/) turns any place on the map into a puzzle. You frame a view, choose how many pieces, and the page cuts the picture and scatters the pieces on a table. Everything below happens in your browser; the picture never leaves it.

## Taking the picture

The map is drawn by WebGL on a canvas. To keep what it shows, the page waits until the map is **idle** (every tile loaded and drawn), and then copies the canvas inside a `render` event, because outside one the browser may already have cleared the drawing buffer. The part of the canvas under the viewfinder frame is cropped out, at the screen's own pixel density, so a phone gets a sharp picture too.

The map's credit (OpenStreetMap, OpenFreeMap and OpenMapTiles) is stamped on the picture itself, in a corner, so that it stays with the picture whatever is done with it.

## Cutting it

The number of pieces you ask for is only a wish. The picture is 3 to 2, and square pieces are what a puzzle needs, so the page tries every number of rows and picks the columns and rows whose count is nearest the wish and whose cells are nearest square. "About 60" may be 54.

<figure>
  <img src="/blog-media/jigsaw-cutting.webp" alt="On the left, one jigsaw edge drawn in coloured parts: a straight run, a shoulder, a round knob, a shoulder and a straight run. On the right, six pieces pulled apart so that each knob can be seen to fit the hollow of its neighbour" width="780" height="330" loading="lazy" />
  <figcaption>One edge is five curves. Six pieces cut with the same edges fit one another exactly.</figcaption>
</figure>

Each edge between two pieces is drawn once, as a few cubic Bézier curves: straight, a smooth shoulder, a round knob on a narrower neck, the shoulder again, and straight. Each edge gets a random direction (a knob for one piece, a hollow for the other), and a small random shift and size, from a seeded generator, so that no two edges look alike but a puzzle can be cut the same way again. The edge is then used **twice**: forward in one piece's outline and reversed in the next one's. They are the same curve, so they fit with no gap and no overlap.

That is not just a hope; it is a test. The area of every piece is measured, and the pieces' areas must add up to the area of the picture. If any edge were drawn differently on its two sides, the sum would be out.

A piece's outline reaches about 30% of a cell beyond its square, so each piece's picture is made with that margin: the map is drawn into the shape of the piece, clipped by the outline, with a thin dark line and a light one inside it that make it look raised.

## Snapping

Each piece belongs to a **group**. At first every piece is its own group. When you let go of a group:

- If it is within a fifth of a cell of its own place in the frame, the whole group jumps to that place and is **locked** there; locked pieces cannot be picked up again, which stops a finished corner being dragged apart by accident.
- Otherwise, if any of its pieces lies within that distance of the place it should have beside a neighbour, the two groups **merge**, and move as one from then on.

The pieces' places are known from their row and column alone, so neither check looks at the picture. Done is when every piece is locked.

## Keeping it fast

Five hundred pieces, each a few thousand pixels, is a lot to draw sixty times a second. Two things make it light:

- Each piece is cut **once** into its own small canvas, with a margin for its tabs, as the puzzle is made, while a progress bar counts them. Drawing the table is then only copying these, and pieces off the screen are skipped.
- The table is drawn only when something has changed, in an animation frame, never on a timer.

Finding the piece under a pointer uses the piece's own outline as a path, so you pick up the piece you pointed at, not the one whose square is under it, and the one on top where several overlap.

## Phones and keyboards

A finger moves a piece, two fingers pinch the table, and a finger on bare table pans it. The wheel zooms about the pointer. Where dragging is not possible, "Place one for me" puts a loose piece where it belongs, which is also how the tests and a keyboard play it.

## What is kept

Nothing is sent anywhere, apart from the map tiles the map itself loads. The puzzle is not saved; the place and the number of pieces are kept in the page address, so that a link takes a friend to the same view.

## The code

The cutting is in [cutting.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/domain/cutting.ts) and the snapping in [board.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/domain/board.ts), with [tests](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/domain/cutting.test.ts) of the areas and of the joins. The picture is taken in [makePuzzle.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/services/makePuzzle.ts), the pieces made in [sprites.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/services/sprites.ts), and the table is [PuzzleBoard.tsx](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/components/PuzzleBoard.tsx). The figure above is made by [a script](https://github.com/pramilk/map-showcase/blob/main/scripts/generate-jigsaw-figure.mjs) that uses the game's own cutting code. Play it: [Map jigsaw](/map-jigsaw/).
