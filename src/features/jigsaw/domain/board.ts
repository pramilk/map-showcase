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
  /**
   * Quarter turns clockwise, 0 to 3, about the middle of its cell; a piece fits only the right way up (0). The pieces of
   * a group are always turned alike.
   */
  turns: number;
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
  /** Whether the pieces were scattered turned, so that turning them is part of the puzzle. */
  turned: boolean;
}

type Vector = { x: number; y: number };

/** A vector turned by quarter turns clockwise, as seen on a screen, where y points down. */
export function quarterTurn({ x, y }: Vector, turns: number): Vector {
  switch (((turns % 4) + 4) % 4) {
    case 1:
      return { x: -y, y: x };
    case 2:
      return { x: -x, y: -y };
    case 3:
      return { x: y, y: -x };
    default:
      return { x, y };
  }
}

/** The middle of a piece's cell, on the table, which is what it turns about. */
export const centreOf = (board: Board, piece: Pick<Piece, 'x' | 'y'>): Vector => ({
  x: piece.x + board.cellWidth / 2,
  y: piece.y + board.cellHeight / 2,
});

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
  /** Scatters each piece turned a random number of quarter turns. */
  turned?: boolean;
}

/**
 * How far apart the middles of scattered pieces are kept, as a share of a piece's larger side: first far enough that
 * not even the tabs touch, then less as the table fills, and at the least far enough that no two cells overlap.
 */
const ROOMS = [1.4, 1.25, 1.1, 1];
const TRIES = 80;

/**
 * Middles for `count` pieces round the frame. Each is a random spot that is clear of the frame and of every piece put
 * down before it; where none is found, the pieces are allowed closer, and on a crowded table a spot clear of the frame
 * is enough. This keeps the pieces apart where the table has room, and never stops.
 */
function scatter(
  table: NewBoard['table'],
  picture: Vector & { width: number; height: number },
  size: number,
  count: number,
  random: () => number,
): Vector[] {
  const half = size / 2;
  // Kept clear of the frame by a tab's length, so that no piece seems to be in it.
  const reach = size * 0.25;
  const offFrame = ({ x, y }: Vector) =>
    x + half <= picture.x - reach ||
    x - half >= picture.x + picture.width + reach ||
    y + half <= picture.y - reach ||
    y - half >= picture.y + picture.height + reach;
  const anywhere = (): Vector => ({
    x: half + random() * Math.max(0, table.width - size),
    y: half + random() * Math.max(0, table.height - size),
  });
  const placed: Vector[] = [];
  for (let n = 0; n < count; n++) {
    let spot: Vector | null = null;
    for (const room of ROOMS) {
      const apart = room * size;
      for (let tries = 0; tries < TRIES && !spot; tries++) {
        const candidate = anywhere();
        const free =
          offFrame(candidate) &&
          placed.every((other) => Math.abs(other.x - candidate.x) >= apart || Math.abs(other.y - candidate.y) >= apart);
        if (free) spot = candidate;
      }
      if (spot) break;
    }
    for (let tries = 0; tries < TRIES && !spot; tries++) {
      const candidate = anywhere();
      if (offFrame(candidate) || tries === TRIES - 1) spot = candidate;
    }
    placed.push(spot ?? anywhere());
  }
  return placed;
}

/** A board with every piece alone and scattered over the table, none on the frame and, where there is room, none on another. */
export function newBoard({ grid, cellWidth, cellHeight, table, random, turned = false }: NewBoard): Board {
  const frame = {
    x: (table.width - grid.columns * cellWidth) / 2,
    y: (table.height - grid.rows * cellHeight) / 2,
  };
  const picture = { ...frame, width: grid.columns * cellWidth, height: grid.rows * cellHeight };
  const places = scatter(table, picture, Math.max(cellWidth, cellHeight), grid.columns * grid.rows, random);
  const pieces: Piece[] = [];
  for (let row = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++) {
      const middle = places[pieces.length] ?? { x: 0, y: 0 };
      const turns = turned ? Math.floor(random() * 4) : 0;
      pieces.push({
        column,
        row,
        x: middle.x - cellWidth / 2,
        y: middle.y - cellHeight / 2,
        group: row * grid.columns + column + 1,
        turns,
      });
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
    turned,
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

/** The middle of a group: the average of its pieces' middles. */
export function middleOf(board: Board, group: number): Vector {
  const members = membersOf(board, group);
  const sum = members.reduce(
    (total, piece) => {
      const centre = centreOf(board, piece);
      return { x: total.x + centre.x, y: total.y + centre.y };
    },
    { x: 0, y: 0 },
  );
  return { x: sum.x / Math.max(1, members.length), y: sum.y / Math.max(1, members.length) };
}

/**
 * Turns a loose group a quarter turn clockwise (1) or anticlockwise (-1) about a point of the table, by default its
 * middle: each piece turns, and its middle goes round the point, so the group stays together.
 */
export function turnGroup(board: Board, group: number, by: 1 | -1, about: Vector = middleOf(board, group)): void {
  if (group === LOCKED) return;
  for (const piece of membersOf(board, group)) {
    const centre = centreOf(board, piece);
    const turned = quarterTurn({ x: centre.x - about.x, y: centre.y - about.y }, by);
    piece.x = about.x + turned.x - board.cellWidth / 2;
    piece.y = about.y + turned.y - board.cellHeight / 2;
    piece.turns = (((piece.turns + by) % 4) + 4) % 4;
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
  /** The group it is part of now, which is another's if it joined one. */
  group: number;
}

/**
 * What happens when a group is let go: if a piece is near its place in the frame, and the right way up, the group moves
 * to it exactly and is locked; if a piece is near where it belongs beside a neighbour of another group, turned the same
 * way, it moves to that, and the two are one group. This goes on until nothing is near any more, for a piece may join a
 * group that is itself near its place.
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
        return piece.turns === 0 && Math.hypot(piece.x - place.x, piece.y - place.y) <= near;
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
          if (!other || !inside || other.group === current || other.turns !== piece.turns) continue;
          // Where the other piece should be, if this one is where it should be, against where it is. Turned pieces
          // have their neighbours turned round them too.
          const beside = quarterTurn({ x: dc * board.cellWidth, y: dr * board.cellHeight }, piece.turns);
          const offX = other.x - piece.x - beside.x;
          const offY = other.y - piece.y - beside.y;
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
  return { joins, locked: current === LOCKED, group: current };
}

/** How many pieces are in their place. */
export const placedCount = (board: Board): number => board.pieces.filter((piece) => piece.group === LOCKED).length;

export const isSolved = (board: Board): boolean => placedCount(board) === board.pieces.length;
