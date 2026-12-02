import { describe, expect, it } from 'vitest';
import {
  type Board,
  isSolved,
  LOCKED,
  membersOf,
  moveGroup,
  newBoard,
  type Piece,
  placedCount,
  placeOf,
  raise,
  SNAP,
  settle,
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
    expect(result).toEqual({ joins: 1, locked: true });
    expect([piece.x, piece.y]).toEqual([place.x, place.y]);
    expect(piece.group).toBe(LOCKED);
    expect(board.order).not.toContain(LOCKED);
    expect(placedCount(board)).toBe(1);
  });

  it('does nothing for a piece that is far from everything', () => {
    const board = make();
    const piece = at(board, 0, 0);
    put(piece, 50, 50);
    expect(settle(board, piece.group)).toEqual({ joins: 0, locked: false });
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
