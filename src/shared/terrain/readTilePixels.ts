import { TERRAIN_TILE_SIZE } from './terrarium';

/** The RGBA pixels of a terrain tile picture. */
export async function readTilePixels(url: string): Promise<Uint8ClampedArray> {
  const response = await fetch(url);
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
}
