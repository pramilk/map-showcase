---

title: Dijkstra’s algorithm, and how it routes on real roads
description: How the classic shortest path algorithm works, with an animation, and what it takes to use it on a road network with turn penalties, one-way streets and a hundred million nodes.
published: 2026-11-30
group: routing
---

Dijkstra’s algorithm finds the cheapest way from one point in a network to others. Edsger Dijkstra published it in 1959, and it is still the base of many route finders.

## The idea

Think of roads as a graph. Junctions and bends are nodes. A stretch of road between two nodes is an edge, and each edge has a cost, here the seconds it takes to drive it.

The algorithm keeps a list of places it knows how to reach, and the cost of reaching each. Then it repeats three steps:

1. Take the place with the lowest cost off the list.
2. That cost is now final. No other way there can be cheaper, because every other way starts from something at least as expensive.
3. For each road leaving it, add the road’s cost and put the far end on the list.

The search spreads out evenly in travel cost, like water, until it reaches what you asked for. Press play to watch it:

<search-animation algorithm="dijkstra"></search-animation>

Dark green is the start, orange the goal, and the black bars are walls. Notice how much is explored in the wrong direction. [A* fixes that](/blog/a-star-and-other-routing-algorithms/).

<figure>
  <img src="/blog-media/dijkstra.gif" alt="Dijkstra’s algorithm labelling the nodes of a small weighted graph one by one" width="283" height="222" loading="lazy" />
  <figcaption>The same steps on a small weighted graph. Image: Ibmua, public domain, via <a href="https://commons.wikimedia.org/wiki/File:Dijkstra_Animation.gif">Wikimedia Commons</a>.</figcaption>
</figure>

## In code

```
queue = [(0, start)]
while queue is not empty:
    cost, node = queue.pop_smallest()
    if node is already done: continue
    mark node done
    for road in roads_from(node):
        queue.push(cost + road.seconds, road.end)
```

The argument in step 2 only holds if no road has a negative cost. Travel time never does.

## The queue is where the time goes

Finding the smallest item has to be fast. With a binary heap the whole search takes time proportional to (V + E) log V, for V nodes and E edges. The version used here keeps entries in plain parallel arrays and sifts only their positions, so it creates no object for every road it looks at.

## What real roads add

- **One-way streets:** each direction is its own edge.
- **Speeds:** an edge’s cost is its length divided by its speed.
- **Turns and signals:** a left turn or a traffic light adds seconds, so the cost of a road depends on the road you arrived by.
- **Banned turns:** skipped when the arriving road matches a restriction. This breaks the rule that a node is finished once: the fastest way into a junction may be one that may not turn where you need to go. So a junction with a banned turn is expanded once for each road arriving at it. An earlier version here did not, and reported some places as impossible to leave.

## One start, many destinations

Ordering delivery stops needs the drive time between every pair. One search can answer for all destinations at once: run it from a stop and keep going until every other stop is done. For 30 stops that is 30 searches, not 870.

In a test on a desktop computer, with 30 stops across 16 km of Seattle, each search settled roughly 100,000 to 250,000 nodes and took about 0.1 to 0.4 seconds. Larger areas take longer, because the search spreads over a bigger circle.

## Keeping it contained

A destination that cannot be reached, such as a dead end with the wrong one-way direction, would let the search wander for hours of driving. This site limits each search to a box around the stops, with room for detours.

See also [how travel time areas are calculated](/blog/how-isochrones-are-so-fast/), which uses the same search with a time limit.

## The code

The source is open:

- [The search that stops once every target is reached](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/OneToManySearch.ts)
- [Its priority queue](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/MinHeap.ts)
- [The cost of driving a road and turning](https://github.com/pramilk/map-showcase/blob/main/src/shared/routing/carCost.ts)
