import { describe, expect, it } from 'vitest';
import { nodeKey, tileKey } from './graphFormat';
import { parseGraphTile } from './parseGraphTile';
import { encodeGraphTile } from './testing/encodeGraphTile';
import { STRAIGHT_ROAD } from './testing/straightRoad';

describe('parseGraphTile', () => {
  it('restores coordinates and edge targets', () => {
    const tile = parseGraphTile(encodeGraphTile(STRAIGHT_ROAD));
    expect(tile.n).toBe(3);
    expect(tile.lon[2]).toBe(-1_223_280_000);
    expect([...tile.first]).toEqual([0, 1, 3, 4]);
    expect(tile.toKey[0]).toBe(nodeKey(tile.key, 1));
  });

  it('resolves targets in another tile', () => {
    const tile = parseGraphTile(
      encodeGraphTile({
        ...STRAIGHT_ROAD,
        edges: [{ from: 0, to: { dx: 1, dy: 0, index: 7 }, len: 10, access: 4 }],
      }),
    );
    expect(tile.toKey[0]).toBe(nodeKey(tileKey(STRAIGHT_ROAD.x + 1, STRAIGHT_ROAD.y), 7));
  });

  it('refuses another format, short data and truncated data', () => {
    expect(() => parseGraphTile(encodeGraphTile({ ...STRAIGHT_ROAD, version: 4 }))).toThrow('format 4');
    expect(() => parseGraphTile(new ArrayBuffer(8))).toThrow('too short');
    expect(() => parseGraphTile(encodeGraphTile(STRAIGHT_ROAD).slice(0, 60))).toThrow('truncated');
  });
});
