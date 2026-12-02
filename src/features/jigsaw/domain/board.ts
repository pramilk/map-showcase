// The pieces of a puzzle on the table: where each is, which belong together, and what happens when one is let go.
// Pieces are joined into groups that move as one; the group that is in its place in the frame is locked. No drawing.
import type { Grid } from './cutting';

/** The group of pieces that are in their place, which cannot be moved. */
export const LOCKED = 0;

export interface Piece {
  column: number;
  row: number;
  /** Where the piece's cell has its top-left corner, on the table. */
  x: number;
  y: number;
  /** The group it belongs to; every piece starts alone. */
  group: number;
}

export interface Board {
  columns: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  /** Where the top-left corner of the finished picture is, on the table. */
  frame: { x: number; y: number };
  /** By row, then column. */
  pieces: Piece[];
  /** The loose groups from the bottom of the heap to the top. */
  order: number[];
}

/** How near, as a share of the smaller side of a cell, a piece must be to its neighbour or its place to snap to it. */
export const SNAP = 0.22;

const snapDistance = (board: Board) => SNAP * Math.min(board.cellWidth, board.cellHeight);

export interface NewBoard {
  grid: Grid;
  cellWidth: number;
  cellHeight: number;
  /** The size of the table, which the picture's frame is in the middle of. */
  table: { width: number; height: number };
  random: () => number;
}

/** A board with every piece alone and scattered over the table, none on the frame. */
export function newBoard({ grid, cellWidth, cellHeight, table, random }: NewBoard): Board {
  const frame = {
    x: (table.width - grid.columns * cellWidth) / 2,
    y: (table.height - grid.rows * cellHeight) / 2,
  };
  const pieces: Piece[] = [];
  const clear = (x: number, y: number) =>
    x + cellWidth < frame.x ||
    x > frame.x + grid.columns * cellWidth ||
    y + cellHeight < frame.y ||
    y > frame.y + grid.rows * cellHeight;
  for (let row = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++) {
      let x = 0;
      let y = 0;
      // Anywhere on the table that is not over the picture's place, as far as luck allows.
      for (let tries = 0; tries < 60; tries++) {
        x = random() * (table.width - cellWidth);
        y = random() * (table.height - cellHeight);
        if (clear(x, y)) break;
      }
      pieces.push({ column, row, x, y, group: row * grid.columns + column + 1 });
    }
  }
  return {
    columns: grid.columns,
    rows: grid.rows,
    cellWidth,
    cellHeight,
    frame,
    pieces,
    order: pieces.map((piece) => piece.group),
  };
}

export const membersOf = (board: Board, group: number): Piece[] =>
  board.pieces.filter((piece) => piece.group === group);

export function moveGroup(board: Board, group: number, dx: number, dy: number): void {
  for (const piece of membersOf(board, group)) {
    piece.x += dx;
    piece.y += dy;
  }
}

/** Puts a group on top of the heap. */
export function raise(board: Board, group: number): void {
  board.order = [...board.order.filter((each) => each !== group), group];
}

/** The place of a piece in the picture on the table. */
export const placeOf = (board: Board, piece: Pick<Piece, 'column' | 'row'>) => ({
  x: board.frame.x + piece.column * board.cellWidth,
  y: board.frame.y + piece.row * board.cellHeight,
});

function join(board: Board, from: number, into: number): void {
  for (const piece of board.pieces) if (piece.group === from) piece.group = into;
  board.order = board.order.filter((each) => each !== from && each !== LOCKED);
  if (into !== LOCKED && !board.order.includes(into)) board.order.push(into);
}

export interface Settled {
  /** How many times the group joined another, or its place. */
  joins: number;
  /** Whether it ended in its place. */
  locked: boolean;
}

/**
 * What happens when a group is let go: if a piece is near its place in the frame, the group moves to it exactly and is
 * locked; if a piece is near where it belongs beside a neighbour of another group, it moves to that, and the two are one
 * group. This goes on until nothing is near any more, for a piece may join a group that is itself near its place.
 */
export function settle(board: Board, group: number): Settled {
  const near = snapDistance(board);
  let joins = 0;
  let current = group;
  for (let guard = 0; guard < board.pieces.length + 4; guard++) {
    const members = membersOf(board, current);
    let changed = false;

    if (current !== LOCKED) {
      const home = members.find((piece) => {
        const place = placeOf(board, piece);
        return Math.hypot(piece.x - place.x, piece.y - place.y) <= near;
      });
      if (home) {
        const place = placeOf(board, home);
        moveGroup(board, current, place.x - home.x, place.y - home.y);
        join(board, current, LOCKED);
        current = LOCKED;
        joins++;
        changed = true;
      }
    }

    if (!changed) {
      for (const piece of members) {
        for (const [dc, dr] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const other = board.pieces[(piece.row + dr) * board.columns + piece.column + dc];
          const inside =
            piece.column + dc >= 0 &&
            piece.column + dc < board.columns &&
            piece.row + dr >= 0 &&
            piece.row + dr < board.rows;
          if (!other || !inside || other.group === current) continue;
          // Where the other piece should be, if this one is where it should be, against where it is.
          const offX = other.x - piece.x - dc * board.cellWidth;
          const offY = other.y - piece.y - dr * board.cellHeight;
          if (Math.hypot(offX, offY) > near) continue;
          const into = other.group;
          moveGroup(board, current, offX, offY);
          join(board, current, into);
          current = into;
          joins++;
          changed = true;
          break;
        }
        if (changed) break;
      }
    }
    if (!changed) break;
  }
  return { joins, locked: current === LOCKED };
}

/** How many pieces are in their place. */
export const placedCount = (board: Board): number => board.pieces.filter((piece) => piece.group === LOCKED).length;

export const isSolved = (board: Board): boolean => placedCount(board) === board.pieces.length;
