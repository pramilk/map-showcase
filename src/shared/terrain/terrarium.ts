// The Terrarium encoding of AWS Terrain Tiles: the colour of a pixel is a height.

export const TERRAIN_TILE_SIZE = 256;

/** Metres = R * 256 + G + B / 256 - 32768, from the RGBA pixels of a tile. */
export function terrariumHeight(pixels: Uint8ClampedArray, column: number, row: number): number {
  const i = (row * TERRAIN_TILE_SIZE + column) * 4;
  return (pixels[i] ?? 0) * 256 + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0) / 256 - 32768;
}
