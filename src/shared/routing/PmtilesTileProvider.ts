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
