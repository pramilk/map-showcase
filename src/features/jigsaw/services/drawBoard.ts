// Drawing the table: the frame the picture goes in, the pieces that are in their place, and the loose ones on top.
import { type Board, LOCKED } from '../domain/board';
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
  /** Colours for the frame, from the page's theme. */
  colors: { frame: string; frameEdge: string };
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
  { peek, carried, colors }: DrawOptions,
  width: number,
  height: number,
  pixelRatio: number,
): void {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, width * pixelRatio, height * pixelRatio);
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
      const x = piece.x - sprite.margin;
      const y = piece.y - sprite.margin;
      if (x > right || y > bottom || x + sprite.canvas.width < left || y + sprite.canvas.height < top) continue;
      context.drawImage(sprite.canvas, x, y);
    }
  };

  drawGroup(LOCKED);
  for (const group of board.order) {
    if (group === carried) {
      context.save();
      context.shadowColor = 'rgba(0, 0, 0, 0.45)';
      context.shadowBlur = 18 * pixelRatio;
      context.shadowOffsetY = 6 * pixelRatio;
      drawGroup(group);
      context.restore();
    } else drawGroup(group);
  }
}

/** The loose piece, if any, under a point of the table: the one on top where several lie. */
export function pieceAt(
  board: Board,
  sprites: readonly Sprite[],
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
) {
  const onTop = new Map(board.order.map((group, index) => [group, index]));
  let found: { index: number; rank: number } | null = null;
  board.pieces.forEach((piece, index) => {
    const rank = onTop.get(piece.group);
    if (rank === undefined) return;
    const sprite = sprites[index];
    if (!sprite) return;
    const localX = x - piece.x + sprite.margin;
    const localY = y - piece.y + sprite.margin;
    if (localX < 0 || localY < 0 || localX > sprite.canvas.width || localY > sprite.canvas.height) return;
    if (!context.isPointInPath(sprite.path, localX, localY)) return;
    if (!found || rank > found.rank) found = { index, rank };
  });
  return found === null ? null : (board.pieces[(found as { index: number }).index] ?? null);
}
