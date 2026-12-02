// Drawing the table: the frame the picture goes in, the pieces that are in their place, and the loose ones on top.
import { type Board, centreOf, LOCKED, type Piece, quarterTurn } from '../domain/board';
import type { Sprite } from './sprites';

/** How the table is seen: scaled, and moved so that its point (0, 0) is at (x, y) on the screen, in CSS pixels. */
export interface View {
  scale: number;
  x: number;
  y: number;
  /** How far the table is turned, in radians. */
  angle: number;
}

export interface DrawOptions {
  /** Shows the whole picture faintly in its frame, to be copied. */
  peek: CanvasImageSource | null;
  /** The group being carried, which is drawn with a shadow under it. */
  carried: number | null;
  /** The group last touched, which keys and the turn buttons act on; it is drawn with a glow round it. */
  selected: number | null;
  /** Colours for the frame and the glow, from the page's theme. */
  colors: { frame: string; frameEdge: string; selected: string };
}

/** Draws a piece where it lies, turned about the middle of its cell. */
function drawPiece(context: CanvasRenderingContext2D, board: Board, piece: Piece, sprite: Sprite): void {
  if (piece.turns === 0) {
    context.drawImage(sprite.canvas, piece.x - sprite.margin, piece.y - sprite.margin);
    return;
  }
  const centre = centreOf(board, piece);
  context.save();
  context.translate(centre.x, centre.y);
  context.rotate((piece.turns * Math.PI) / 2);
  context.drawImage(sprite.canvas, -board.cellWidth / 2 - sprite.margin, -board.cellHeight / 2 - sprite.margin);
  context.restore();
}

/** The table point under a point of the screen. */
export const tableAt = (view: View, screenX: number, screenY: number) => {
  const [dx, dy] = [screenX - view.x, screenY - view.y];
  const [cos, sin] = [Math.cos(view.angle), Math.sin(view.angle)];
  return { x: (dx * cos + dy * sin) / view.scale, y: (-dx * sin + dy * cos) / view.scale };
};

/** The view that puts a point of the table at a point of the screen, at the scale and angle of `view`. */
export function pinned(view: View, table: { x: number; y: number }, screenX: number, screenY: number): View {
  const [cos, sin] = [Math.cos(view.angle), Math.sin(view.angle)];
  return {
    ...view,
    x: screenX - view.scale * (table.x * cos - table.y * sin),
    y: screenY - view.scale * (table.x * sin + table.y * cos),
  };
}

/** Draws everything, into a canvas of `width` by `height` CSS pixels at `pixelRatio` pixels each. */
export function drawBoard(
  context: CanvasRenderingContext2D,
  board: Board,
  sprites: readonly Sprite[],
  view: View,
  { peek, carried, selected, colors }: DrawOptions,
  width: number,
  height: number,
  pixelRatio: number,
): void {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, width * pixelRatio, height * pixelRatio);
  // The pieces are finer than the screen when the whole table is shown; the best filter keeps them crisp, not grainy.
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  const k = pixelRatio * view.scale;
  context.setTransform(
    k * Math.cos(view.angle),
    k * Math.sin(view.angle),
    -k * Math.sin(view.angle),
    k * Math.cos(view.angle),
    pixelRatio * view.x,
    pixelRatio * view.y,
  );

  const pictureWidth = board.columns * board.cellWidth;
  const pictureHeight = board.rows * board.cellHeight;
  // The frame, where the picture goes.
  context.fillStyle = colors.frame;
  context.fillRect(board.frame.x, board.frame.y, pictureWidth, pictureHeight);
  if (peek) {
    context.globalAlpha = 0.5;
    context.drawImage(peek, board.frame.x, board.frame.y, pictureWidth, pictureHeight);
    context.globalAlpha = 1;
  }
  context.lineWidth = 2 / view.scale;
  context.setLineDash([10 / view.scale, 8 / view.scale]);
  context.strokeStyle = colors.frameEdge;
  context.strokeRect(board.frame.x, board.frame.y, pictureWidth, pictureHeight);
  context.setLineDash([]);

  // What can be seen of the table, so that pieces off the screen are not drawn.
  const corners = [
    tableAt(view, 0, 0),
    tableAt(view, width, 0),
    tableAt(view, 0, height),
    tableAt(view, width, height),
  ];
  const left = Math.min(...corners.map((corner) => corner.x));
  const right = Math.max(...corners.map((corner) => corner.x));
  const top = Math.min(...corners.map((corner) => corner.y));
  const bottom = Math.max(...corners.map((corner) => corner.y));
  const drawGroup = (group: number) => {
    for (const piece of board.pieces) {
      if (piece.group !== group) continue;
      const sprite = sprites[piece.row * board.columns + piece.column];
      if (!sprite) continue;
      // Half the image's larger side round its middle holds it however it is turned.
      const centre = centreOf(board, piece);
      const reach = Math.max(sprite.canvas.width, sprite.canvas.height) / 2;
      if (centre.x - reach > right || centre.y - reach > bottom || centre.x + reach < left || centre.y + reach < top)
        continue;
      drawPiece(context, board, piece, sprite);
    }
  };
  /** A group with a shadow or a glow: drawn once with it, then again without, so the glow is only round the edge. */
  const drawLit = (group: number, light: (context: CanvasRenderingContext2D) => void) => {
    context.save();
    light(context);
    drawGroup(group);
    context.restore();
    drawGroup(group);
  };

  drawGroup(LOCKED);
  for (const group of board.order) {
    if (group === carried)
      drawLit(group, (lit) => {
        lit.shadowColor = 'rgba(0, 0, 0, 0.45)';
        lit.shadowBlur = 18 * pixelRatio;
        lit.shadowOffsetY = 6 * pixelRatio;
      });
    else if (group === selected)
      drawLit(group, (lit) => {
        lit.shadowColor = colors.selected;
        lit.shadowBlur = 14 * pixelRatio;
      });
    else drawGroup(group);
  }
}

/** A point of the table in a piece's own image, as if the piece were not turned. */
export function pointInPiece(board: Board, piece: Piece, margin: number, x: number, y: number) {
  const centre = centreOf(board, piece);
  const back = quarterTurn({ x: x - centre.x, y: y - centre.y }, -piece.turns);
  return { x: back.x + board.cellWidth / 2 + margin, y: back.y + board.cellHeight / 2 + margin };
}

/**
 * The loose piece, if any, under a point of the table: the one on top where several lie. A point on a piece's outline
 * counts first; failing that, a point in its cell does, so that a blank between tabs is not a hole a click falls through.
 */
export function pieceAt(
  board: Board,
  sprites: readonly Sprite[],
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
) {
  const onTop = new Map(board.order.map((group, index) => [group, index]));
  let onOutline: { piece: Piece; rank: number } | null = null;
  let inCell: { piece: Piece; rank: number } | null = null;
  // The outlines are in the images' own pixels; the canvas may be zoomed and turned for drawing, which would move them.
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  board.pieces.forEach((piece, index) => {
    const rank = onTop.get(piece.group);
    if (rank === undefined) return;
    const sprite = sprites[index];
    if (!sprite) return;
    const local = pointInPiece(board, piece, sprite.margin, x, y);
    if (local.x < 0 || local.y < 0 || local.x > sprite.canvas.width || local.y > sprite.canvas.height) return;
    if (context.isPointInPath(sprite.path, local.x, local.y)) {
      if (!onOutline || rank > onOutline.rank) onOutline = { piece, rank };
      return;
    }
    const cellX = local.x - sprite.margin;
    const cellY = local.y - sprite.margin;
    const inside = cellX >= 0 && cellY >= 0 && cellX <= board.cellWidth && cellY <= board.cellHeight;
    if (inside && (!inCell || rank > inCell.rank)) inCell = { piece, rank };
  });
  context.restore();
  const best = (onOutline ?? inCell) as { piece: Piece } | null;
  return best?.piece ?? null;
}
