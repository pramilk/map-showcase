// <search-animation algorithm="dijkstra|astar|greedy">: shows a search spreading over a grid. A custom element, so a
// Markdown article can use it without any framework.
import { type Algorithm, demoGrid, isAlgorithm, type SearchTrace, traceSearch } from '../domain/gridSearch';

const CELL = 18;
const CELLS_PER_SECOND = 90;
const NAMES: Record<Algorithm, string> = { dijkstra: 'Dijkstra', astar: 'A*', greedy: 'Greedy best-first' };

export class SearchAnimation extends HTMLElement {
  #grid = demoGrid();
  #trace: SearchTrace = { visited: [], path: [] };
  #shown = 0;
  #frame = 0;
  #canvas = document.createElement('canvas');
  #status = document.createElement('p');

  connectedCallback(): void {
    const name = this.getAttribute('algorithm');
    const algorithm = isAlgorithm(name) ? name : 'dijkstra';
    this.#trace = traceSearch(this.#grid, algorithm);

    this.#canvas.width = this.#grid.width * CELL;
    this.#canvas.height = this.#grid.height * CELL;
    this.#canvas.style.cssText = 'width:100%;height:auto;border-radius:12px';
    this.#canvas.setAttribute('role', 'img');
    this.#canvas.setAttribute('aria-label', `${NAMES[algorithm]} exploring a grid from a start to a goal`);
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.textContent = `Play ${NAMES[algorithm]}`;
    replay.className = 'min-h-11 rounded-lg border border-line px-4 text-sm font-semibold';
    replay.addEventListener('click', () => this.#play());
    this.#status.className = 'text-sm text-muted tabular-nums';

    const bar = document.createElement('div');
    bar.className = 'flex flex-wrap items-center gap-3';
    bar.append(replay, this.#status);
    this.className = 'mt-5 flex flex-col gap-3';
    this.replaceChildren(this.#canvas, bar);
    // At rest the finished search is shown; nothing moves until asked.
    this.#shown = this.#trace.visited.length;
    this.#draw();
  }

  disconnectedCallback(): void {
    cancelAnimationFrame(this.#frame);
  }

  #play(): void {
    cancelAnimationFrame(this.#frame);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.#shown = this.#trace.visited.length;
      this.#draw();
      return;
    }
    const started = performance.now();
    const step = (now: number) => {
      this.#shown = Math.min(this.#trace.visited.length, Math.round(((now - started) / 1000) * CELLS_PER_SECOND));
      this.#draw();
      if (this.#shown < this.#trace.visited.length) this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
  }

  #draw(): void {
    const finished = this.#shown >= this.#trace.visited.length;
    this.#status.textContent = finished
      ? `${this.#trace.visited.length} cells explored, route of ${this.#trace.path.length - 1} steps`
      : `${this.#shown} cells explored`;
    const context = this.#canvas.getContext('2d');
    if (!context) return;
    const fill = (cell: number, color: string, inset = 1) => {
      context.fillStyle = color;
      const x = (cell % this.#grid.width) * CELL;
      const y = Math.floor(cell / this.#grid.width) * CELL;
      context.fillRect(x + inset, y + inset, CELL - 2 * inset, CELL - 2 * inset);
    };
    context.fillStyle = '#dfe6e2';
    context.fillRect(0, 0, this.#canvas.width, this.#canvas.height);
    for (let cell = 0; cell < this.#grid.width * this.#grid.height; cell++) fill(cell, '#ffffff');
    for (const cell of this.#grid.walls) fill(cell, '#2c3b35', 0);
    for (const cell of this.#trace.visited.slice(0, this.#shown)) fill(cell, '#a9d3c2');
    if (finished) for (const cell of this.#trace.path) fill(cell, '#c2490f', 4);
    fill(this.#grid.start, '#14513f', 2);
    fill(this.#grid.goal, '#c2490f', 2);
  }
}
