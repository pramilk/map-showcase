import { describe, expect, it, vi } from 'vitest';
import { PmtilesTileProvider } from './PmtilesTileProvider';
import { encodeGraphTile } from './testing/encodeGraphTile';
import { ROAD_X, ROAD_Y, STRAIGHT_ROAD } from './testing/straightRoad';

describe('PmtilesTileProvider', () => {
  it('fetches each tile once and then returns it synchronously', async () => {
    const getZxy = vi.fn(async () => ({ data: encodeGraphTile(STRAIGHT_ROAD) }));
    const provider = new PmtilesTileProvider({ getZxy });
    const [first, second] = await Promise.all([provider.get(ROAD_X, ROAD_Y), provider.get(ROAD_X, ROAD_Y)]);
    expect(first).toBe(second);
    expect(provider.get(ROAD_X, ROAD_Y)).toBe(first);
    expect(getZxy).toHaveBeenCalledTimes(1);
  });

  it('treats a missing tile as empty and retries after a failure', async () => {
    const getZxy = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    const provider = new PmtilesTileProvider({ getZxy });
    await expect(provider.get(1, 2)).rejects.toThrow('offline');
    expect((await provider.get(1, 2)).n).toBe(0);
  });
});
