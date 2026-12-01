import type { PMTiles } from 'pmtiles';
import { emptyTile, type GraphTile } from './GraphTile';
import { ROUTING_GRAPH_ZOOM, tileKey } from './graphFormat';
import { parseGraphTile } from './parseGraphTile';
import type { TileProvider } from './TileProvider';

/** Reads tiles from a routing PMTiles archive and keeps them parsed. */
export class PmtilesTileProvider implements TileProvider {
  readonly #archive: Pick<PMTiles, 'getZxy'>;
  readonly #tiles = new Map<number, GraphTile | Promise<GraphTile>>();

  constructor(archive: Pick<PMTiles, 'getZxy'>) {
    this.#archive = archive;
  }

  get(x: number, y: number): GraphTile | Promise<GraphTile> {
    const key = tileKey(x, y);
    const cached = this.#tiles.get(key);
    if (cached) return cached;
    const loading = this.#load(x, y, key);
    this.#tiles.set(key, loading);
    return loading;
  }

  // Each request takes a few hundred milliseconds, so asking for several at once matters far more than their size.
  prefetch(x: number, y: number): void {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const tile = this.get(x + dx, y + dy);
        // A failure here is not the search's concern: it asks again if it needs the tile.
        if (tile instanceof Promise) tile.catch(() => {});
      }
    }
  }

  async #load(x: number, y: number, key: number): Promise<GraphTile> {
    try {
      const response = await this.#archive.getZxy(ROUTING_GRAPH_ZOOM, x, y);
      const tile = response ? parseGraphTile(response.data) : emptyTile(x, y);
      this.#tiles.set(key, tile);
      return tile;
    } catch (error) {
      // Forget the failure so a later search retries.
      this.#tiles.delete(key);
      throw error;
    }
  }
}
