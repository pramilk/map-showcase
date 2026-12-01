import { emptyTile, type GraphTile } from '../GraphTile';
import { tileKey } from '../graphFormat';
import { parseGraphTile } from '../parseGraphTile';
import type { TileProvider } from '../TileProvider';
import { encodeGraphTile, type FixtureTile } from './encodeGraphTile';

/** An in-memory tile provider over hand-built tiles. */
export class FixtureTiles implements TileProvider {
  readonly #tiles: Map<number, GraphTile>;

  constructor(tiles: readonly FixtureTile[]) {
    this.#tiles = new Map(tiles.map((tile) => [tileKey(tile.x, tile.y), parseGraphTile(encodeGraphTile(tile))]));
  }

  get(x: number, y: number): GraphTile {
    return this.#tiles.get(tileKey(x, y)) ?? emptyTile(x, y);
  }
}
