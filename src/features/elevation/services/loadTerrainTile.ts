import { TERRAIN_TILE_SIZE, type TerrainTileLoader } from './TerrariumElevationSource';

/** AWS Terrain Tiles, an open dataset. */
const TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

export const loadTerrainTile: TerrainTileLoader = async (z, x, y) => {
  const response = await fetch(`${TILE_URL}/${z}/${x}/${y}.png`);
  if (!response.ok) throw new Error(`Terrain tile failed with status ${response.status}`);
  // The pixel values are numbers, so the browser must not adjust their colors.
  const image = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const canvas = new OffscreenCanvas(TERRAIN_TILE_SIZE, TERRAIN_TILE_SIZE);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot read terrain images');
  context.drawImage(image, 0, 0);
  image.close();
  return context.getImageData(0, 0, TERRAIN_TILE_SIZE, TERRAIN_TILE_SIZE).data;
};
