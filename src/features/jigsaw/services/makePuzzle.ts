// Making a puzzle from the map: a picture of what is in the frame, cut into pieces and scattered on a table.
import type { MapSurface } from '../../../shared/map/MapSurface';
import { type Board, newBoard } from '../domain/board';
import { cutEdges, gridFor, seeded } from '../domain/cutting';
import { cutSprites, type Sprite } from './sprites';

export interface Puzzle {
  board: Board;
  sprites: readonly Sprite[];
  /** The whole picture, for peeking at. */
  picture: HTMLCanvasElement;
}

export interface PuzzleRequest {
  surface: MapSurface;
  /** The element of the map that holds its canvas, and the frame drawn over it that marks the picture. */
  mapBox: HTMLElement;
  frame: HTMLElement;
  pieces: number;
  /** Scatters the pieces turned. */
  turned: boolean;
  onProgress: (done: number, total: number) => void;
}

export type PuzzleMaker = (request: PuzzleRequest) => Promise<Puzzle>;

/** The widest a picture is made: more would make pieces that are only a bigger blur. */
const MAX_WIDTH = 1800;
const CREDIT = '© OpenStreetMap contributors · OpenFreeMap · OpenMapTiles';

/** What is inside the frame of a picture of the whole map, at up to MAX_WIDTH, with the credit the map's data needs. */
export function cropToFrame(shot: HTMLCanvasElement, mapBox: HTMLElement, frame: HTMLElement): HTMLCanvasElement {
  const canvas = mapBox.querySelector('canvas') ?? mapBox;
  const map = canvas.getBoundingClientRect();
  const inside = frame.getBoundingClientRect();
  // The picture of the map is in device pixels; the frame is in CSS pixels.
  const k = shot.width / map.width;
  const [sx, sy, sw, sh] = [
    (inside.left - map.left) * k,
    (inside.top - map.top) * k,
    inside.width * k,
    inside.height * k,
  ];
  const width = Math.min(MAX_WIDTH, Math.round(sw));
  const height = Math.round((width * sh) / sw);
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const context = out.getContext('2d');
  if (!context) throw new Error('The picture could not be made.');
  context.drawImage(shot, sx, sy, sw, sh, 0, 0, width, height);
  // The map's data must be credited wherever its picture goes, and a puzzle is a picture.
  const size = Math.max(11, Math.round(width * 0.011));
  context.font = `${size}px Inter, Arial, sans-serif`;
  const label = context.measureText(CREDIT).width;
  context.fillStyle = 'rgba(255, 255, 255, 0.78)';
  context.fillRect(width - label - size * 1.6, height - size * 1.9, label + size * 1.6, size * 1.9);
  context.fillStyle = '#26332d';
  context.textBaseline = 'middle';
  context.fillText(CREDIT, width - label - size * 0.8, height - size * 0.95);
  return out;
}

/**
 * Table room for the pieces, as a multiple of the picture's sides: enough that the pieces can lie apart round the
 * frame, with room between them for their tabs, and more the more pieces there are.
 */
const tableFactor = (pieces: number) => (pieces > 120 ? 2.4 : 2.1);

export const makePuzzle: PuzzleMaker = async ({ surface, mapBox, frame, pieces, turned, onProgress }) => {
  const shot = await surface.capture();
  const picture = cropToFrame(shot, mapBox, frame);
  const grid = gridFor(pieces, picture.width / picture.height);
  const seed = Math.floor(Math.random() * 2 ** 31);
  const cellWidth = picture.width / grid.columns;
  const cellHeight = picture.height / grid.rows;
  const sprites = await cutSprites(
    { picture, grid, edges: cutEdges(grid, seeded(seed)), cellWidth, cellHeight },
    onProgress,
  );
  const factor = tableFactor(grid.pieces);
  const board = newBoard({
    grid,
    cellWidth,
    cellHeight,
    table: { width: picture.width * factor, height: picture.height * factor },
    random: seeded(seed + 1),
    turned,
  });
  return { board, sprites, picture };
};
