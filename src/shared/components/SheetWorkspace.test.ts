import { describe, expect, it } from 'vitest';
import { sheetHeights, snapAfterDrag } from './SheetWorkspace';

const HEIGHTS = sheetHeights(800, 16);

describe('sheetHeights', () => {
  it('gives a peek of a fixed size, half the workspace and nearly all of it', () => {
    expect(HEIGHTS.peek).toBe(112);
    expect(HEIGHTS.half).toBe(440);
    expect(HEIGHTS.full).toBe(748);
  });

  it('never goes below the peek in a short workspace', () => {
    const short = sheetHeights(100, 16);
    expect(short.half).toBe(short.peek);
    expect(short.full).toBe(short.peek);
  });
});

describe('snapAfterDrag', () => {
  it('settles at the nearest height when let go slowly', () => {
    expect(snapAfterDrag(400, HEIGHTS, 0, 'peek')).toBe('half');
    expect(snapAfterDrag(150, HEIGHTS, 0, 'half')).toBe('peek');
    expect(snapAfterDrag(700, HEIGHTS, 0, 'half')).toBe('full');
  });

  it('moves one step for a quick flick, up or down', () => {
    expect(snapAfterDrag(200, HEIGHTS, 2, 'peek')).toBe('half');
    expect(snapAfterDrag(300, HEIGHTS, -2, 'half')).toBe('peek');
  });

  it('stays at the ends when flicked further', () => {
    expect(snapAfterDrag(740, HEIGHTS, 2, 'full')).toBe('full');
    expect(snapAfterDrag(112, HEIGHTS, -2, 'peek')).toBe('peek');
  });
});
