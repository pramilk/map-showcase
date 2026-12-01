// A small grid world for showing how search algorithms explore. Each step costs 1; walls cannot be entered.
import { MinHeap } from '../../../shared/routing/MinHeap';

export type Algorithm = 'dijkstra' | 'astar' | 'greedy';

export interface Grid {
  width: number;
  height: number;
  walls: ReadonlySet<number>;
  start: number;
  goal: number;
}

export interface SearchTrace {
  /** Cells in the order the search settled them. */
  visited: number[];
  /** The route found, start to goal; empty if there is none. */
  path: number[];
}

export const isAlgorithm = (value: unknown): value is Algorithm =>
  value === 'dijkstra' || value === 'astar' || value === 'greedy';

/** Two walls with gaps on opposite sides, so the direct way is blocked. */
export function demoGrid(width = 32, height = 18): Grid {
  const walls = new Set<number>();
  const column = (x: number, from: number, to: number) => {
    for (let y = from; y < to; y++) walls.add(y * width + x);
  };
  column(Math.floor(width * 0.38), 0, Math.floor(height * 0.72));
  column(Math.floor(width * 0.66), Math.floor(height * 0.28), height);
  const middle = Math.floor(height / 2) * width;
  return { width, height, walls, start: middle + 3, goal: middle + width - 4 };
}

function neighbours({ width, height, walls }: Grid, cell: number): number[] {
  const x = cell % width;
  const y = Math.floor(cell / width);
  return [
    x > 0 ? cell - 1 : -1,
    x < width - 1 ? cell + 1 : -1,
    y > 0 ? cell - width : -1,
    y < height - 1 ? cell + width : -1,
  ].filter((next) => next >= 0 && !walls.has(next));
}

/**
 * Dijkstra orders by cost so far; A* adds an estimate of the cost still to come; greedy uses the estimate alone,
 * which is quick but can return a longer route.
 */
export function traceSearch(grid: Grid, algorithm: Algorithm): SearchTrace {
  const { width, start, goal } = grid;
  const estimate = (cell: number) =>
    Math.abs((cell % width) - (goal % width)) + Math.abs(Math.floor(cell / width) - Math.floor(goal / width));
  const priority = (cost: number, cell: number) => {
    if (algorithm === 'dijkstra') return cost;
    // The tiny extra weight breaks ties toward the goal, as route planners do.
    return algorithm === 'astar' ? cost + estimate(cell) * 1.001 : estimate(cell);
  };

  const queue = new MinHeap();
  const cost = new Map<number, number>([[start, 0]]);
  const from = new Map<number, number>();
  const done = new Set<number>();
  const visited: number[] = [];
  queue.push(priority(0, start), start, 0, -1, false, -1);

  while (queue.size > 0) {
    const at = queue.pop();
    if (!at || done.has(at.node)) continue;
    const cell = at.node;
    done.add(cell);
    visited.push(cell);
    if (cell === goal) {
      const path = [goal];
      for (let step = from.get(goal); step !== undefined; step = from.get(step)) path.unshift(step);
      return { visited, path };
    }
    for (const next of neighbours(grid, cell)) {
      const total = (cost.get(cell) ?? 0) + 1;
      if (done.has(next) || total >= (cost.get(next) ?? Number.POSITIVE_INFINITY)) continue;
      cost.set(next, total);
      from.set(next, cell);
      queue.push(priority(total, next), next, total, -1, false, -1);
    }
  }
  return { visited, path: [] };
}
