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

## Laying the pieces out

A puzzle is no fun if the pieces start in piles. The table is about twice the picture's width and height, with the picture's frame in the middle, and each piece is put down in turn at a random spot that is clear of the frame (by a tab's length) and of every piece already down. "Clear" means the middles are at least 1.4 times a piece's size apart across or down, so even the tabs do not touch. When no such spot turns up after 80 tries, the pieces are allowed a little closer, down to exactly one piece apart, so the cells never overlap; only on a table too crowded even for that is any spot off the frame accepted. This is a simple form of what is called dart throwing, or Poisson-disc sampling, and for 500 pieces it takes a few milliseconds. The random numbers come from a seeded generator, so a test can lay out the same table every time.

## Turned pieces

With "Turned pieces" each piece starts turned 0, 1, 2 or 3 quarter turns. A piece's position is kept as the top-left corner of its cell as if it were not turned, and it is drawn turned about the middle of its cell. Turning a group turns each piece a quarter and swings each piece's middle round a point, `(x, y)` → `(−y, x)` for a quarter turn clockwise on a screen, where y points down, so the group stays together. A tap turns about the point tapped, so the piece stays under your finger; the buttons turn about the group's middle.

The snapping rules learn about turns in two places. A piece only locks in the frame when it is not turned. And two pieces only join when they are turned alike, at the offset of their neighbour turned the same way: a piece's right-hand neighbour is to its right when it is upright, below it after a quarter turn, and to its left after a half turn.

## Keeping it fast

Five hundred pieces, each a few thousand pixels, is a lot to draw sixty times a second. Two things make it light:

- Each piece is cut **once** into its own small canvas, with a margin for its tabs, as the puzzle is made, while a progress bar counts them. Drawing the table is then only copying these, and pieces off the screen are skipped.
- The table is drawn only when something has changed, in an animation frame, never on a timer.

## Picking up a piece

Finding the piece under a pointer uses the piece's own outline as a path, so you pick up the piece you pointed at, not the one whose square is under it, and the one on top where several overlap. The point is taken from the screen to the table (undoing the zoom, the pan and any turn of the table), then into the piece's own picture (undoing the piece's turn), and tested with the canvas's `isPointInPath`.

That last step had a bug worth telling. `isPointInPath` applies the canvas's **current transform** to the path, but not to the point. The canvas is left set to the table's zoom after drawing, so the outline was tested scaled while the point was not, and a press found a piece only where the two happened to line up: dragging seemed to work at some zooms and some places, and not others. The test now resets the transform first. If the point misses the outline, a point inside the piece's cell still counts, so that a blank between two tabs is not a hole a press falls through.

A second bug made dragging stop altogether. The board keeps a list of the pointers that are down, so that two of them can be told to pinch. A release outside the browser window was never seen, so a pointer stayed in the list, and every later press looked like a second finger: it zoomed instead of carrying. A lost pointer capture now counts as a release, and a mouse press clears anything left over, as a mouse has one pointer.

The pointer shows what it is over: a hand (`grab`) over a piece that can be picked up, a closed hand (`grabbing`) while carrying, and the usual arrow elsewhere. The last piece touched is **chosen**: it is drawn with a yellow glow (drawn once with a coloured canvas shadow, then again without, so that the glow is only round its edge), and the keys and the turn buttons act on it.

## Phones and keyboards

A finger moves a piece, two fingers pinch the table, and a finger on bare table pans it. The wheel zooms about the pointer. On a phone the table is above the panel, so the page scrolls it into view when the puzzle is made. The arrow keys move the chosen piece (Shift for bigger steps), R turns it, and Escape lets it go; where dragging is not possible, "Place one for me" puts a loose piece where it belongs, turning it the right way up first.

## What is kept

Nothing is sent anywhere, apart from the map tiles the map itself loads. The puzzle is not saved; the place, the number of pieces and whether they are turned are kept in the page address, so that a link takes a friend to the same view.

## The code

The cutting is in [cutting.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/domain/cutting.ts) and the snapping in [board.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/domain/board.ts), with [tests](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/domain/cutting.test.ts) of the areas and of the joins. The picture is taken in [makePuzzle.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/services/makePuzzle.ts), the pieces made in [sprites.ts](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/services/sprites.ts), and the table is [PuzzleBoard.tsx](https://github.com/pramilk/map-showcase/blob/main/src/features/jigsaw/components/PuzzleBoard.tsx). The figure above is made by [a script](https://github.com/pramilk/map-showcase/blob/main/scripts/generate-jigsaw-figure.mjs) that uses the game's own cutting code. Play it: [Map jigsaw](/map-jigsaw/).
