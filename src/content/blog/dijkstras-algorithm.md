---

title: Dijkstra’s algorithm, and how it routes on real roads
description: How the classic shortest path algorithm works, and what it takes to use it on a road network with turn penalties, one-way streets and a hundred million nodes.
published: 2026-11-30
---

Dijkstra’s algorithm finds the cheapest way from one point in a network to others. Edsger Dijkstra published it in 1959, and it is still the base of many route finders.

## The idea

Think of roads as a graph. Junctions and bends are nodes. A stretch of road between two nodes is an edge, and each edge has a cost, here the seconds it takes to drive it.

The algorithm keeps a list of places it knows how to reach, and the cost of reaching each. Then it repeats three steps:

1. Take the place with the lowest cost off the list.
2. That cost is now final. No other way there can be cheaper, because every other way starts from something at least as expensive.
3. For each road leaving it, add the road’s cost and put the far end on the list.

The result is that the search spreads out evenly in travel time, like water, until it reaches what you asked for.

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

Finding the smallest item has to be fast. A binary heap does it in a number of steps that grows with the logarithm of the queue’s size. The version used here keeps its data in plain parallel arrays, so it does not create an object for every road it looks at.

## What real roads add

- **One-way streets:** each direction is its own edge.
- **Speeds:** an edge’s cost is its length divided by its speed.
- **Turns and signals:** a left turn or a traffic light adds seconds, so the cost of a road depends on the road you arrived by.
- **Banned turns:** skipped when the arriving road matches a restriction. The version used here checks only the way a node was first reached, which can occasionally miss a slightly slower legal route.

## One start, many destinations

Ordering delivery stops needs the drive time between every pair. One search can answer for all destinations at once: run it from a stop and keep going until every other stop is done. For 30 stops that is 30 searches, not 870.

In a test on a desktop computer, with 30 stops across 16 km of Seattle, each search settled roughly 100,000 to 250,000 nodes and took about 0.1 to 0.4 seconds. Larger areas take longer, because the search spreads over a bigger circle.

## Keeping it contained

A destination that cannot be reached, such as a dead end with the wrong one-way direction, would let the search wander for hours of driving. This site limits each search to a box around the stops, with room for detours.

## Beyond Dijkstra

For one start and one destination, A* explores less by favoring roads that head the right way. For continental distances, methods such as contraction hierarchies prepare shortcuts ahead of time and answer far faster, at the cost of more preparation.

See also [how travel time areas are calculated](/blog/how-isochrones-are-so-fast/), which uses the same search with a time limit.
