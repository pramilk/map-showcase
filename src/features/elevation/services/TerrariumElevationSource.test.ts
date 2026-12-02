import { describe, expect, it, vi } from 'vitest';
import { TERRAIN_TILE_SIZE } from '../../../shared/terrain/terrarium';
import { hoverZoomFor, TerrariumElevationSource, zoomFor } from './TerrariumElevationSource';

/** A tile of one height everywhere. */
const flat = (metres: number) => {
  const value = metres + 32768;
  const pixels = new Uint8ClampedArray(TERRAIN_TILE_SIZE * TERRAIN_TILE_SIZE * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = Math.floor(value / 256);
    pixels[i + 1] = value % 256;
  }
  return pixels;
};

const points = [
  { lat: 47.6, lon: -122.33 },
  { lat: 47.6001, lon: -122.3301 },
];
const signal = new AbortController().signal;

describe('TerrariumElevationSource', () => {
  it('decodes heights and fetches each tile once', async () => {
    const load = vi.fn(async () => flat(123));
    const source = new TerrariumElevationSource(load);
    expect(await source.elevations(points, 20, signal)).toEqual([123, 123]);
    await source.elevations(points, 20, signal);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('tries a failed tile again and honours cancellation', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(flat(-5));
    const source = new TerrariumElevationSource(load);
    await expect(source.elevations(points, 20, signal)).rejects.toThrow('offline');
    expect(await source.elevations(points, 20, signal)).toEqual([-5, -5]);
    await expect(source.elevations(points, 20, AbortSignal.abort())).rejects.toThrow('abort');
  });

  it('gives the height of one place at a detail that follows the map zoom', async () => {
    const load = vi.fn(async () => flat(812));
    const source = new TerrariumElevationSource(load);
    expect(await source.elevationAt(points[0] ?? { lat: 0, lon: 0 }, 9.6, signal)).toBe(812);
    expect(load).toHaveBeenCalledWith(11, expect.any(Number), expect.any(Number));
    expect(hoverZoomFor(1)).toBe(2);
    expect(hoverZoomFor(17)).toBe(13);
    await expect(source.elevationAt({ lat: 0, lon: 0 }, 3, AbortSignal.abort())).rejects.toThrow('abort');
  });

  it('asks for less detail on longer paths', () => {
    expect(zoomFor(100, 47)).toBe(13);
    expect(zoomFor(100_000, 47)).toBe(11);
    expect(zoomFor(5_000_000, 47)).toBe(6);
  });
});
