import { MAX_SNAP_M } from './snapToRoad';

/** A requested point is too far from any road to route to. */
export class UnroutablePointError extends Error {
  readonly index: number;

  constructor(index: number) {
    super(`Point ${index + 1} is more than ${MAX_SNAP_M} m from a road`);
    this.name = 'UnroutablePointError';
    this.index = index;
  }
}
