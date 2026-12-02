import type { LatLon } from '../../../shared/geo/LatLon';
import { TERRAIN_TILE_SIZE, terrariumHeight } from '../../../shared/terrain/terrarium';
import type { ElevationSource } from './ElevationSource';

/** RGBA pixels of one terrain tile. */
export type TerrainTileLoader = (z: number, x: number, y: number) => Promise<Uint8ClampedArray>;

const MIN_ZOOM = 6;
/** Finer tiles add little: the source data is about 10 m in the US. */
const MAX_ZOOM = 13;
/** A path is fetched at a zoom where it crosses about this many tiles at most. */
const TILES_ALONG_PATH = 12;
const EARTH_CIRCUMFERENCE_M = 40_075_016;

export function zoomFor(lengthMetres: number, latitude: number): number {
  const metresAcrossWorld = EARTH_CIRCUMFERENCE_M * Math.cos((latitude * Math.PI) / 180);
  const zoom = Math.floor(Math.log2((TILES_ALONG_PATH * metresAcrossWorld) / Math.max(lengthMetres, 1)));
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/**
 * The terrain tile zoom for a place on a map at this zoom. Map tiles are 512 pixels and terrain tiles 256, so one
 * level finer matches a terrain pixel to a screen pixel; finer than that would only fetch more.
 */
export function hoverZoomFor(mapZoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(0, Math.round(mapZoom) + 1));
}

/** Blends the four pixels around a position given in pixels within the tile. */
function bilinear(pixels: Uint8ClampedArray, x: number, y: number): number {
  const clamp = (value: number) => Math.min(TERRAIN_TILE_SIZE - 1, Math.max(0, value));
  const left = Math.floor(x - 0.5);
  const top = Math.floor(y - 0.5);
  const across = x - 0.5 - left;
  const down = y - 0.5 - top;
  const row = (r: number) =>
    terrariumHeight(pixels, clamp(left), clamp(r)) * (1 - across) +
    terrariumHeight(pixels, clamp(left + 1), clamp(r)) * across;
  return row(top) * (1 - down) + row(top + 1) * down;
}

/** Elevation from Terrarium-encoded PNG tiles. Tiles are kept, so moving a point fetches little. */
export class TerrariumElevationSource implements ElevationSource {
  readonly #load: TerrainTileLoader;
  readonly #tiles = new Map<string, Promise<Uint8ClampedArray>>();

  constructor(load: TerrainTileLoader) {
    this.#load = load;
  }

  async elevations(points: readonly LatLon[], lengthMetres: number, signal: AbortSignal): Promise<number[]> {
    const zoom = zoomFor(lengthMetres, points[0]?.lat ?? 0);
    const heights = await Promise.all(points.map((point) => this.#heightOf(point, zoom)));
    signal.throwIfAborted();
    return heights;
  }

  async elevationAt(point: LatLon, mapZoom: number, signal: AbortSignal): Promise<number> {
    const height = await this.#heightOf(point, hoverZoomFor(mapZoom));
    signal.throwIfAborted();
    return height;
  }

  async #heightOf({ lat, lon }: LatLon, zoom: number): Promise<number> {
    const tiles = 2 ** zoom;
    const radians = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
    const x = Math.min(tiles - 1e-9, ((lon + 180) / 360) * tiles);
    const y = ((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2) * tiles;
    const tileX = Math.floor(x);
    const tileY = Math.floor(y);
    const pixels = await this.#tile(zoom, tileX, tileY);
    return bilinear(pixels, (x - tileX) * TERRAIN_TILE_SIZE, (y - tileY) * TERRAIN_TILE_SIZE);
  }

  #tile(z: number, x: number, y: number): Promise<Uint8ClampedArray> {
    const key = `${z}/${x}/${y}`;
    let tile = this.#tiles.get(key);
    if (!tile) {
      tile = this.#load(z, x, y);
      this.#tiles.set(key, tile);
      // A failed tile is forgotten so that it is tried again.
      tile.catch(() => this.#tiles.delete(key));
    }
    return tile;
  }
}
