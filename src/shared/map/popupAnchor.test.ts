import { describe, expect, it } from 'vitest';
import { popupAnchorAwayFrom } from './popupAnchor';

const POINT = { x: 200, y: 200 };

describe('popupAnchorAwayFrom', () => {
  it('hangs the popup below a point whose line goes up, and above one whose line goes down', () => {
    expect(popupAnchorAwayFrom(POINT, { x: 190, y: 50 })).toBe('top');
    expect(popupAnchorAwayFrom(POINT, { x: 210, y: 400 })).toBe('bottom');
  });

  it('hangs the popup to the right of a point whose line goes left, and to the left of one whose line goes right', () => {
    expect(popupAnchorAwayFrom(POINT, { x: 20, y: 180 })).toBe('left');
    expect(popupAnchorAwayFrom(POINT, { x: 400, y: 220 })).toBe('right');
  });
});
