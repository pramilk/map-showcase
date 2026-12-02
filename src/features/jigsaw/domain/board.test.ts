import { describe, expect, it } from 'vitest';
import {
  type Board,
  centreOf,
  isSolved,
  LOCKED,
  membersOf,
  moveGroup,
  newBoard,
  type Piece,
  placedCount,
  placeOf,
  quarterTurn,
  raise,
  SNAP,
  settle,
  turnGroup,
} from './board';
import { seeded } from './cutting';

const grid = { columns: 4, rows: 3, pieces: 12 };
const make = (): Board =>
  newBoard({ grid, cellWidth: 100, cellHeight: 80, table: { width: 1200, height: 900 }, random: seeded(3) });
const at = (board: Board, column: number, row: number): Piece => board.pieces[row * grid.columns + column] as Piece;

/** Puts a piece, alone, at a place on the table. */
const put = (piece: Piece, x: number, y: number) => {
  piece.x = x;
  piece.y = y;
};

describe('newBoard', () => {
  it('scatters every piece, alone, none on the picture, with the frame in the middle of the table', () => {
    const board = make();
    expect(board.pieces).toHaveLength(12);
    expect(new Set(board.pieces.map((piece) => piece.group)).size).toBe(12);
    expect(board.order).toHaveLength(12);
    expect(board.frame).toEqual({ x: 400, y: 330 });
    for (const piece of board.pieces) {
      const overlaps =
        piece.x + 100 > board.frame.x &&
        piece.x < board.frame.x + 400 &&
        piece.y + 80 > board.frame.y &&
        piece.y < board.frame.y + 240;
      expect(overlaps).toBe(false);
    }
  });

  it('lays the pieces apart where there is room, none on another, all the right way up unless asked', () => {
    const board = make();
    for (const [i, a] of board.pieces.entries())
      for (const b of board.pieces.slice(i + 1))
        expect(Math.abs(a.x - b.x) >= 100 || Math.abs(a.y - b.y) >= 100).toBe(true);
    expect(board.pieces.every((piece) => piece.turns === 0)).toBe(true);
    expect(board.turned).toBe(false);
  });

  it('keeps the pieces of a real-sized puzzle apart, on a table as large as the page makes it', () => {
    const big = { columns: 12, rows: 8, pieces: 96 };
    const board = newBoard({
      grid: big,
      cellWidth: 100,
      cellHeight: 100,
      table: { width: 1200 * 2.1, height: 800 * 2.1 },
      random: seeded(7),
    });
    let touching = 0;
    for (const [i, a] of board.pieces.entries())
      for (const b of board.pieces.slice(i + 1)) if (Math.abs(a.x - b.x) < 100 && Math.abs(a.y - b.y) < 100) touching++;
    expect(touching).toBe(0);
  });

  it('scatters pieces turned when asked', () => {
    const board = newBoard({
      grid,
      cellWidth: 100,
      cellHeight: 80,
      table: { width: 1200, height: 900 },
      random: seeded(3),
      turned: true,
    });
    expect(board.turned).toBe(true);
    expect(new Set(board.pieces.map((piece) => piece.turns)).size).toBeGreaterThan(1);
  });
});

describe('turning', () => {
  it('turns vectors a quarter at a time, clockwise on the screen', () => {
    expect(quarterTurn({ x: 1, y: 0 }, 1)).toEqual({ x: -0, y: 1 });
    expect(quarterTurn({ x: 1, y: 0 }, 2)).toEqual({ x: -1, y: -0 });
    expect(quarterTurn({ x: 1, y: 0 }, -1)).toEqual({ x: 0, y: -1 });
    expect(quarterTurn({ x: 3, y: 4 }, 4)).toEqual({ x: 3, y: 4 });
  });

  it('turns a joined group about its middle, keeping it together, and four turns bring it back', () => {
    const board = make();
    const left = at(board, 0, 0);
    const right = at(board, 1, 0);
    put(left, 100, 100);
    put(right, 200, 100);
    settle(board, right.group);
    expect(left.group).toBe(right.group);
    turnGroup(board, left.group, 1);
    expect([left.turns, right.turns]).toEqual([1, 1]);
    // Side by side, turned clockwise: the right-hand piece is now below the left one.
    expect(centreOf(board, right).x - centreOf(board, left).x).toBeCloseTo(0, 9);
    expect(centreOf(board, right).y - centreOf(board, left).y).toBeCloseTo(100, 9);
    for (let i = 0; i < 3; i++) turnGroup(board, left.group, 1);
    expect([left.x, left.y, right.x, right.y].map((n) => Math.round(n))).toEqual([100, 100, 200, 100]);
    expect(left.turns).toBe(0);
  });

  it('turns about a given point, which stays where it is', () => {
    const board = make();
    const piece = at(board, 0, 0);
    put(piece, 100, 100);
    const centre = centreOf(board, piece);
    turnGroup(board, piece.group, -1, centre);
    expect(centreOf(board, piece)).toEqual(centre);
    expect(piece.turns).toBe(3);
  });

  it('does not lock a turned piece in its place, nor join pieces turned differently', () => {
    const board = make();
    const piece = at(board, 2, 1);
    const place = placeOf(board, piece);
    put(piece, place.x + 5, place.y);
    piece.turns = 1;
    expect(settle(board, piece.group).locked).toBe(false);

    const left = at(board, 0, 0);
    const right = at(board, 1, 0);
    put(left, 100, 100);
    put(right, 205, 100);
    right.turns = 2;
    expect(settle(board, right.group).joins).toBe(0);
  });

  it('joins turned pieces where they fit as turned: a half-turned pair has its right piece on the left', () => {
    const board = make();
    const left = at(board, 0, 0);
    const right = at(board, 1, 0);
    left.turns = 2;
    right.turns = 2;
    put(left, 300, 100);
    put(right, 300 - 100 + 6, 100 + 4);
    expect(settle(board, right.group).joins).toBe(1);
    expect([right.x, right.y]).toEqual([200, 100]);
  });
});

describe('moving', () => {
  it('moves a whole group, and raises it to the top of the heap', () => {
    const board = make();
    const piece = at(board, 1, 1);
    const [x, y] = [piece.x, piece.y];
    moveGroup(board, piece.group, 10, -5);
    expect([piece.x, piece.y]).toEqual([x + 10, y - 5]);
    raise(board, piece.group);
    expect(board.order.at(-1)).toBe(piece.group);
    expect(board.order).toHaveLength(12);
  });
});

describe('settle', () => {
  it('locks a piece that is let go near its place, exactly in it', () => {
    const board = make();
    const piece = at(board, 2, 1);
    const place = placeOf(board, piece);
    put(piece, place.x + 12, place.y - 9);
    const result = settle(board, piece.group);
    expect(result).toEqual({ joins: 1, locked: true, group: LOCKED });
    expect([piece.x, piece.y]).toEqual([place.x, place.y]);
    expect(piece.group).toBe(LOCKED);
    expect(board.order).not.toContain(LOCKED);
    expect(placedCount(board)).toBe(1);
  });

  it('does nothing for a piece that is far from everything', () => {
    const board = make();
    const piece = at(board, 0, 0);
    put(piece, 50, 50);
    expect(settle(board, piece.group)).toEqual({ joins: 0, locked: false, group: piece.group });
    expect(piece.group).not.toBe(LOCKED);
  });

  it('joins two pieces that are let go in the right places beside each other, away from the frame', () => {
    const board = make();
    const left = at(board, 0, 0);
    const right = at(board, 1, 0);
    put(left, 100, 100);
    put(right, 100 + 100 + 10, 100 - 8);
    const group = right.group;
    expect(settle(board, group)).toMatchObject({ joins: 1, locked: false });
    expect(left.group).toBe(right.group);
    // The one that was let go moved to fit.
    expect([right.x, right.y]).toEqual([200, 100]);
    expect(board.order.filter((each) => each === left.group)).toHaveLength(1);
    expect(membersOf(board, left.group)).toHaveLength(2);
  });

  it('does not join pieces that are not neighbours, or that are too far from where they would fit', () => {
    const board = make();
    const a = at(board, 0, 0);
    const c = at(board, 2, 0);
    put(a, 100, 100);
    put(c, 300, 100);
    expect(settle(board, c.group).joins).toBe(0);
    const b = at(board, 1, 0);
    put(b, 100 + 100 + SNAP * 80 + 5, 100);
    expect(settle(board, b.group).joins).toBe(0);
  });

  it('carries a group on to its place, and locks it with every piece in it', () => {
    const board = make();
    const a = at(board, 0, 0);
    const b = at(board, 1, 0);
    const c = at(board, 0, 1);
    put(a, 100, 100);
    put(b, 200, 100);
    put(c, 100, 180);
    settle(board, b.group);
    settle(board, c.group);
    expect(new Set([a.group, b.group, c.group]).size).toBe(1);
    // The group is carried to the frame and let go there.
    const place = placeOf(board, a);
    moveGroup(board, a.group, place.x - a.x + 8, place.y - a.y - 6);
    expect(settle(board, a.group).locked).toBe(true);
    expect(placedCount(board)).toBe(3);
    for (const piece of [a, b, c])
      expect([piece.x, piece.y]).toEqual([placeOf(board, piece).x, placeOf(board, piece).y]);
  });

  it('joins a piece to a locked group when it is let go beside the right neighbour, and so into its place', () => {
    const board = make();
    const a = at(board, 0, 0);
    const place = placeOf(board, a);
    put(a, place.x, place.y);
    settle(board, a.group);
    const b = at(board, 1, 0);
    put(b, place.x + 100 + 10, place.y + 10);
    expect(settle(board, b.group).locked).toBe(true);
    expect(b.group).toBe(LOCKED);
  });

  it('is solved when every piece is in its place', () => {
    const board = make();
    expect(isSolved(board)).toBe(false);
    for (const piece of board.pieces) {
      const place = placeOf(board, piece);
      put(piece, place.x, place.y);
      settle(board, piece.group);
    }
    expect(isSolved(board)).toBe(true);
    expect(board.order).toEqual([]);
  });
});
