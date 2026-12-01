// <order-animation>: shows simulated annealing untangling a delivery run. A custom element, so a Markdown article can
// use it without any framework.
import { type AnnealingTrace, type Point, traceAnnealing } from '../domain/annealingTrace';

const WIDTH = 600;
const HEIGHT = 360;
const STOPS = 18;
const FRAMES_PER_SECOND = 18;

export class OrderAnimation extends HTMLElement {
  #trace: AnnealingTrace | undefined;
  #shown = 0;
  #frame = 0;
  #canvas = document.createElement('canvas');
  #status = document.createElement('p');

  connectedCallback(): void {
    this.#trace = traceAnnealing(STOPS, WIDTH, HEIGHT);
    this.#canvas.width = WIDTH * 2;
    this.#canvas.height = HEIGHT * 2;
    this.#canvas.style.cssText = 'width:100%;height:auto;border-radius:12px';
    this.#canvas.setAttribute('role', 'img');
    this.#canvas.setAttribute('aria-label', 'A route through 18 stops being improved by random changes');
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.textContent = 'Play from the order entered';
    replay.className = 'min-h-11 rounded-lg border border-line px-4 text-sm font-semibold';
    replay.addEventListener('click', () => this.#play());
    this.#status.className = 'text-sm text-muted tabular-nums';

    const bar = document.createElement('div');
    bar.className = 'flex flex-wrap items-center gap-3';
    bar.append(replay, this.#status);
    this.className = 'mt-5 flex flex-col gap-3';
    this.replaceChildren(this.#canvas, bar);
    // At rest the finished route is shown; nothing moves until asked.
    this.#shown = this.#trace.frames.length;
    this.#draw();
  }

  disconnectedCallback(): void {
    cancelAnimationFrame(this.#frame);
  }

  #play(): void {
    cancelAnimationFrame(this.#frame);
    const total = this.#trace?.frames.length ?? 0;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.#shown = total;
      this.#draw();
      return;
    }
    const started = performance.now();
    const step = (now: number) => {
      this.#shown = Math.max(0, Math.min(total, Math.floor(((now - started) / 1000) * FRAMES_PER_SECOND)));
      this.#draw();
      if (this.#shown < total) this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
  }

  #draw(): void {
    const trace = this.#trace;
    if (!trace) return;
    const frame = trace.frames[this.#shown];
    const order = frame?.order ?? trace.best;
    const length = Math.round(frame?.length ?? trace.bestLength);
    const first = Math.round(trace.frames[0]?.length ?? 0);
    this.#status.textContent = frame
      ? `${frame.step.toLocaleString('en-US')} changes tried · length ${length} · temperature ${Math.round(frame.temperature)}`
      : `Finished: length ${length}, from ${first} in the order entered`;

    const context = this.#canvas.getContext('2d');
    if (!context) return;
    context.setTransform(2, 0, 0, 2, 0, 0);
    context.fillStyle = '#eef2f0';
    context.fillRect(0, 0, WIDTH, HEIGHT);
    const [start, ...stops] = trace.points as [Point, ...Point[]];
    context.beginPath();
    context.moveTo(...(start as [number, number]));
    for (const stop of order) context.lineTo(...(stops[stop] as [number, number]));
    context.closePath();
    context.lineJoin = 'round';
    context.strokeStyle = '#c2490f';
    context.lineWidth = 2.5;
    context.stroke();
    const dot = ([x, y]: Point, color: string, radius: number) => {
      context.beginPath();
      context.arc(x, y, radius, 0, 2 * Math.PI);
      context.fillStyle = color;
      context.fill();
    };
    for (const stop of stops) dot(stop, '#2c3b35', 4.5);
    dot(start, '#14513f', 8);
  }
}
