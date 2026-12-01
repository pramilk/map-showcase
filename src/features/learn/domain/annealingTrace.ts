import { annealOrder } from '../../../shared/optimize/annealOrder';
import { seededRandom } from '../../../shared/optimize/seededRandom';

export type Point = readonly [x: number, y: number];

export interface AnnealingFrame {
  /** Changes tried so far. */
  step: number;
  order: readonly number[];
  length: number;
  temperature: number;
}

export interface AnnealingTrace {
  points: readonly Point[];
  frames: readonly AnnealingFrame[];
  /** The order the planner would end with. */
  best: readonly number[];
  bestLength: number;
}

const STEPS = 12_000;
const FRAMES = 150;
const START_TEMPERATURE = 120;

/** The length of the round trip from the first point through the others in this order. */
export function tripLength(points: readonly Point[], order: readonly number[]): number {
  let length = 0;
  let at = points[0] as Point;
  for (const stop of [...order, -1]) {
    const next = points[stop + 1] as Point;
    length += Math.hypot(next[0] - at[0], next[1] - at[1]);
    at = next;
  }
  return length;
}

/** Runs the same search as the planner on random places, keeping snapshots to replay. */
export function traceAnnealing(count: number, width: number, height: number): AnnealingTrace {
  const random = seededRandom(11);
  const margin = 20;
  const points: Point[] = Array.from({ length: count + 1 }, () => [
    margin + random() * (width - 2 * margin),
    margin + random() * (height - 2 * margin),
  ]);
  const entered = Array.from({ length: count }, (_, i) => i);
  const frames: AnnealingFrame[] = [
    { step: 0, order: entered, length: tripLength(points, entered), temperature: START_TEMPERATURE },
  ];
  // Snapshots are closer together early on, where most of the change happens.
  const due = new Set(Array.from({ length: FRAMES }, (_, i) => Math.round((STEPS - 1) * ((i + 1) / FRAMES) ** 2)));
  const best = annealOrder(entered, (order) => tripLength(points, order), {
    steps: STEPS,
    startTemperature: START_TEMPERATURE,
    random,
    onStep: (step, order, temperature) => {
      if (due.has(step)) {
        frames.push({ step: step + 1, order: order.slice(), length: tripLength(points, order), temperature });
      }
    },
  });
  return { points, frames, best, bestLength: tripLength(points, best) };
}
