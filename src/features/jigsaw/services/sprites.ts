// Turning the picture into piece images, one canvas for each piece, cut to its outline.
import { type Edges, type Grid, piecePath, TAB_REACH } from '../domain/cutting';

export interface Sprite {
  canvas: HTMLCanvasElement;
  /** How far the image reaches beyond its piece's cell on each side, to hold the tabs. */
  margin: number;
  /** The outline in the image's own coordinates, for telling whether a point is on the piece. */
  path: Path2D;
}

export interface Cut {
  picture: CanvasImageSource;
  grid: Grid;
  edges: Edges;
  cellWidth: number;
  cellHeight: number;
}

const pause = () => new Promise<void>((resolve) => setTimeout(resolve));
/** A page that makes hundreds of images in one go does not paint or answer; it gets a breath after this many. */
const PER_BREATH = 20;

/** The piece at a column and a row: the part of the picture inside its outline, with an edge drawn round it. */
export function cutSprite({ picture, edges, cellWidth, cellHeight }: Cut, column: number, row: number): Sprite {
  const margin = Math.ceil(TAB_REACH * Math.max(cellWidth, cellHeight));
  const width = Math.ceil(cellWidth + 2 * margin);
  const height = Math.ceil(cellHeight + 2 * margin);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const path = new Path2D(
    piecePath(column, row, cellWidth, cellHeight, edges, {
      x: column * cellWidth - margin,
      y: row * cellHeight - margin,
    }),
  );
  if (!context) return { canvas, margin, path };

  context.save();
  context.clip(path);
  context.drawImage(
    picture,
    column * cellWidth - margin,
    row * cellHeight - margin,
    width,
    height,
    0,
    0,
    width,
    height,
  );
  context.restore();

  // A pale edge just inside and a dark one on the cut, so that a piece looks like a piece of card. Their widths follow
  // the size of the piece, so that a finer picture does not make the cuts fade away.
  const edge = Math.max(1.2, Math.min(cellWidth, cellHeight) * 0.0065);
  context.save();
  context.clip(path);
  context.translate(edge * 0.8, edge * 0.8);
  context.lineWidth = edge * 1.4;
  context.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  context.stroke(path);
  context.restore();
  context.lineWidth = edge;
  context.strokeStyle = 'rgba(15, 25, 20, 0.6)';
  context.stroke(path);
  return { canvas, margin, path };
}

/** Every piece, in the order of rows and then columns. It pauses now and then, and says how far it has got. */
export async function cutSprites(
  cut: Cut,
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Sprite[]> {
  const sprites: Sprite[] = [];
  const total = cut.grid.pieces;
  for (let row = 0; row < cut.grid.rows; row++) {
    for (let column = 0; column < cut.grid.columns; column++) {
      signal?.throwIfAborted();
      sprites.push(cutSprite(cut, column, row));
      if (sprites.length % PER_BREATH === 0) {
        onProgress(sprites.length, total);
        await pause();
      }
    }
  }
  onProgress(total, total);
  return sprites;
}
