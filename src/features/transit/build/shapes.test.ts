import { describe, expect, it } from 'vitest';
import { simplify, stopCuts } from './shapes';

describe('shapes', () => {
  it('drops points that lie on a straight line, and keeps the corners', () => {
    expect(simplify([0, 50, 100, 100], [0, 1, 0, 100])).toEqual([0, 2, 3]);
  });

  it('cuts at the segment beside each stop, even on a long straight with no points between', () => {
    // A straight 2 km track with only its ends, then a turn: both stops are beside the first segment.
    const shapeX = [0, 2000, 2000];
    const shapeY = [0, 0, 1000];
    expect(stopCuts(shapeX, shapeY, [300, 1700, 2000], [10, -10, 900])).toEqual([0, 0, 1]);
  });

  it('never goes back along a shape that passes the same place twice', () => {
    // Out along y = 0 and back along y = 20: the stop on the way back is cut on the way back.
    const shapeX = [0, 1000, 1000, 0];
    const shapeY = [0, 0, 20, 20];
    expect(stopCuts(shapeX, shapeY, [900, 500, 500], [0, 0, 20])).toEqual([0, 0, 2]);
  });
});
