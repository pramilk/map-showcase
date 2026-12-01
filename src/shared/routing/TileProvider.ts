import type { GraphTile } from './GraphTile';

export interface TileProvider {
  /** Returns the tile at (x, y): directly once cached, otherwise as a promise. */
  get(x: number, y: number): GraphTile | Promise<GraphTile>;
  /** Starts loading the tile and its neighbours without waiting, so they are ready when a search gets there. */
  prefetch?(x: number, y: number): void;
}
