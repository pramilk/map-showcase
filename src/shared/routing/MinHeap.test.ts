import { describe, expect, it } from 'vitest';
import { MinHeap } from './MinHeap';

describe('MinHeap', () => {
  it('pops entries in order of seconds, with their own data, and then is empty', () => {
    const heap = new MinHeap();
    for (const seconds of [5, 1, 4, 1, 9, 0, 3]) heap.push(seconds, seconds * 10, seconds, -1, false, -1);
    const popped = Array.from({ length: heap.size }, () => {
      const entry = heap.pop();
      return [entry?.seconds, entry?.node];
    });
    expect(popped).toEqual([0, 1, 1, 3, 4, 5, 9].map((seconds) => [seconds, seconds * 10]));
    expect(heap.pop()).toBeUndefined();
  });
});
