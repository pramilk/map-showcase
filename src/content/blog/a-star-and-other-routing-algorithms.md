---

title: A* and the other routing algorithms
description: How A*, greedy search, bidirectional search, landmarks and contraction hierarchies make route finding faster than Dijkstra, with animations to compare them.
published: 2026-11-30
group: routing
---

[Dijkstra’s algorithm](/blog/dijkstras-algorithm/) explores in every direction equally. When there is one destination, most of that work is wasted. The methods below cut it down.

## A*

A* orders places by the cost to reach them **plus an estimate of the cost still to go**. On roads, a safe estimate is the straight-line distance to the goal divided by the fastest speed anywhere.

If the estimate never exceeds the true remaining cost, A* still finds the best route. The closer the estimate is to the truth, the less it explores.

<search-animation algorithm="astar"></search-animation>

<figure>
  <img src="/blog-media/astar.gif" alt="A* exploring around an obstacle toward a goal" width="210" height="210" loading="lazy" />
  <figcaption>A* working around an obstacle. Image: Subh83, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:Astar_progress_animation.gif">Wikimedia Commons</a>.</figcaption>
</figure>

## Greedy best-first

Greedy search uses only the estimate and ignores the cost so far. It heads straight for the goal and is very quick, but it can walk into a trap and return a longer route than necessary. Compare the number of steps with the animation above:

<search-animation algorithm="greedy"></search-animation>

## Bidirectional search

Search from the start and from the goal at once, and stop when the two meet. Two circles of half the radius cover about half the area of one large circle. Care is needed: the first meeting point is not necessarily on the best route.

<step-through>
  <img src="/blog-media/routing-both-ends-1.svg" alt="A search starts at each end" />
  <img src="/blog-media/routing-both-ends-2.svg" alt="Both grow, one step each in turn" />
  <img src="/blog-media/routing-both-ends-3.svg" alt="They meet, having covered about half the area one search would" />
</step-through>

## Landmarks (ALT)

Pick a few landmark nodes and precompute the travel cost from every node to each. The triangle inequality then gives a much better estimate than straight-line distance, because it knows about rivers and mountains. The price is extra stored data.

The **triangle inequality** says a detour is never shorter than going direct. So if the landmark is 30 minutes from here and 12 from the goal, the goal cannot be less than 18 minutes away:

![Here is 30 minutes from a landmark and the goal 12, so here to goal takes at least 18](/blog-media/routing-landmark.svg)

## Contraction hierarchies

Before any query, remove nodes one at a time in order of importance, adding **shortcut** edges that keep distances unchanged. A query then searches only upward in importance, from both ends. Continental routes take milliseconds. Preparation is heavy, and changing costs means preparing again.

![Removing node B between A and C adds a shortcut of 7 minutes, the sum of 3 and 4](/blog-media/routing-shortcut.svg)

## Partitioned methods

Cut the network into cells and precompute how to cross each one. Customizable route planning works this way, and new costs, such as live traffic, can be applied far faster than rebuilding a hierarchy.

## Choosing

| Method                  | Preparation               | Best for                                          |
| ----------------------- | ------------------------- | ------------------------------------------------- |
| Dijkstra                | none                      | Everything within a time limit; many destinations |
| A*                      | none                      | One destination at city distances                 |
| Bidirectional           | none                      | One destination, longer routes                    |
| ALT                     | moderate                  | Better A* where geography causes detours          |
| Contraction hierarchies | heavy                     | Long routes and large matrices                    |
| Partitioned             | heavy, then cheap updates | Long routes with changing costs                   |

On this site, A* finds the route from one point to the next. In tests on Seattle roads it returned exactly the travel times Dijkstra did, while exploring a fifth as many roads for a short walk and half as many for a bike ride; long drives gained little, because the speed bound is far above typical street speeds. [Dijkstra](/blog/dijkstras-algorithm/) is kept for [areas within a time limit](/blog/how-isochrones-are-so-fast/) and for travel times between many delivery stops, which have no single destination to aim at.

## The code

The source is open:

- [The point-to-point search](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/RoutePlanner.ts)
- [The estimate of the time still to go](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/remainingSeconds.ts)
- [Reading the found path back](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/tracePath.ts)
