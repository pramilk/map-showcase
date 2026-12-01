import { describe, expect, it } from 'vitest';
import { demoGrid, isAlgorithm, traceSearch } from './gridSearch';

const grid = demoGrid();
const run = (algorithm: 'dijkstra' | 'astar' | 'greedy') => traceSearch(grid, algorithm);

describe('grid search', () => {
  it('finds an unbroken route around the walls', () => {
    const { path } = run('dijkstra');
    expect(path[0]).toBe(grid.start);
    expect(path.at(-1)).toBe(grid.goal);
    for (const [i, cell] of path.slice(1).entries()) {
      expect([1, grid.width]).toContain(Math.abs(cell - (path[i] ?? 0)));
      expect(grid.walls.has(cell)).toBe(false);
    }
  });

  it('gives A* an equally short route for less exploring', () => {
    expect(run('astar').path).toHaveLength(run('dijkstra').path.length);
    expect(run('astar').visited.length).toBeLessThan(run('dijkstra').visited.length);
  });

  it('lets greedy search explore least, with no promise of the shortest route', () => {
    expect(run('greedy').visited.length).toBeLessThan(run('astar').visited.length);
    expect(run('greedy').path.length).toBeGreaterThanOrEqual(run('dijkstra').path.length);
  });

  it('returns no route when the goal is walled in', () => {
    const closed = new Set([grid.goal - 1, grid.goal + 1, grid.goal - grid.width, grid.goal + grid.width]);
    expect(traceSearch({ ...grid, walls: closed }, 'astar').path).toEqual([]);
  });

  it('knows the algorithm names', () => {
    expect(isAlgorithm('astar')).toBe(true);
    expect(isAlgorithm('bfs')).toBe(false);
  });
});
