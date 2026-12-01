import { describe, expect, it } from 'vitest';
import { cursorOverlay } from './cursorOverlay';

describe('cursorOverlay', () => {
  it('draws a cursor only while there is somewhere to point', () => {
    expect(cursorOverlay(null).data.features).toHaveLength(0);
    expect(cursorOverlay({ lat: 1, lon: 2 }).data.features).toHaveLength(1);
  });
});
