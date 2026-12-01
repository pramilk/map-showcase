import { describe, expect, it } from 'vitest';
import { TERRAIN_TILE_SIZE, terrariumHeight } from './terrarium';

describe('terrariumHeight', () => {
  it('reads a height from the colour of a pixel', () => {
    const pixels = new Uint8ClampedArray(TERRAIN_TILE_SIZE * TERRAIN_TILE_SIZE * 4);
    pixels.set([131, 232, 128, 255], (2 * TERRAIN_TILE_SIZE + 1) * 4);
    expect(terrariumHeight(pixels, 1, 2)).toBe(1000.5);
    expect(terrariumHeight(pixels, 0, 0)).toBe(-32768);
  });
});
