import { describe, expect, it } from 'vitest';
import { traceAnnealing, tripLength } from './annealingTrace';

describe('annealing trace', () => {
  it('measures a round trip', () => {
    const points = [
      [0, 0],
      [3, 0],
      [3, 4],
    ] as const;
    expect(tripLength(points, [0, 1])).toBe(12);
  });

  it('starts from the order entered and ends much shorter, with snapshots on the way', () => {
    const { frames, best, bestLength } = traceAnnealing(14, 600, 360);
    expect(frames[0]).toMatchObject({ step: 0, order: [...best].sort((a, b) => a - b) });
    expect(frames.length).toBeGreaterThan(100);
    expect(bestLength).toBeLessThan((frames[0]?.length ?? 0) * 0.65);
    expect(frames.at(-1)?.length).toBeCloseTo(bestLength, 0);
    expect(frames.at(-1)?.temperature).toBeLessThan(2);
  });
});
