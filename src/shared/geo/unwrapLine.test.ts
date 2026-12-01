import { describe, expect, it } from 'vitest';
import { unwrapLine } from './unwrapLine';

describe('unwrapLine', () => {
  it('keeps a line that crosses the date line in one piece', () => {
    expect(
      unwrapLine([
        [179, 0],
        [-179, 1],
        [179, 0],
      ]),
    ).toEqual([
      [179, 0],
      [181, 1],
      [179, 0],
    ]);
  });
});
