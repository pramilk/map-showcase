import { readTilePixels } from '../../../shared/terrain/readTilePixels';
import type { TerrainTileLoader } from './TerrariumElevationSource';

/** AWS Terrain Tiles, an open dataset. */
const TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

export const loadTerrainTile: TerrainTileLoader = (z, x, y) => readTilePixels(`${TILE_URL}/${z}/${x}/${y}.png`);
