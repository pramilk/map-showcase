import { describe, expect, it } from 'vitest';
import { pinned, tableAt, type View } from './drawBoard';

describe('the turned table', () => {
  const view: View = { scale: 2, x: 100, y: 50, angle: Math.PI / 6 };

  it('finds the table point under a screen point, and the screen point of a table point', () => {
    const table = tableAt(view, 340, 210);
    const back = pinned(view, table, 340, 210);
    expect(back.x).toBeCloseTo(view.x, 9);
    expect(back.y).toBeCloseTo(view.y, 9);
  });

  it('puts the table origin at the view origin', () => {
    const at = tableAt(view, 100, 50);
    expect(at.x).toBeCloseTo(0, 9);
    expect(at.y).toBeCloseTo(0, 9);
  });

  it('sees a quarter turn as the table rotated: its x axis points down the screen', () => {
    const turned: View = { scale: 1, x: 0, y: 0, angle: Math.PI / 2 };
    const at = tableAt(turned, 0, 10);
    expect(at.x).toBeCloseTo(10, 9);
    expect(at.y).toBeCloseTo(0, 9);
  });

  it('keeps a point still while the table turns about it', () => {
    const point = { x: 70, y: 30 };
    const [sx, sy] = [400, 300];
    const start = pinned({ scale: 1.5, x: 0, y: 0, angle: 0 }, point, sx, sy);
    const turned = pinned({ ...start, angle: 1 }, tableAt(start, sx, sy), sx, sy);
    const under = tableAt(turned, sx, sy);
    expect(under.x).toBeCloseTo(point.x, 9);
    expect(under.y).toBeCloseTo(point.y, 9);
  });
});
