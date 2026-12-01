import { describe, expect, it } from 'vitest';
import { bikeProfile } from './bikeProfile';
import { ACCESS_BIKE, ACCESS_WALK, NODE_SIGNAL } from './graphFormat';
import { parseGraphTile } from './parseGraphTile';
import { encodeGraphTile } from './testing/encodeGraphTile';
import { STRAIGHT_ROAD } from './testing/straightRoad';
import { isTravelMode } from './travelModes';
import { walkProfile } from './walkProfile';

const road = (access: number, hill = 64) =>
  parseGraphTile(
    encodeGraphTile({
      ...STRAIGHT_ROAD,
      edges: STRAIGHT_ROAD.edges.map((edge) => ({ ...edge, access, bikeKmh: 18, bikeHill: hill, walkHill: hill })),
    }),
  );

describe('travel profiles', () => {
  it('walks at walking pace, slower uphill', () => {
    expect(walkProfile.seconds(road(ACCESS_WALK), 0, 0, -1, false)).toBeCloseTo(100 / (5.1 / 3.6), 5);
    expect(walkProfile.seconds(road(ACCESS_WALK, 128), 0, 0, -1, false)).toBeCloseTo(200 / (5.1 / 3.6), 5);
  });

  it('rides at the road speed and adds turn and signal time', () => {
    const tile = road(ACCESS_BIKE);
    const straight = bikeProfile.seconds(tile, 0, 0, 0, false);
    expect(straight).toBeCloseTo(20, 5);
    expect(bikeProfile.seconds(tile, NODE_SIGNAL, 0, 0, false)).toBeCloseTo(22, 5);
    // A left turn costs more than a right turn; a U-turn more than either.
    const left = bikeProfile.seconds(tile, 0, 0, 64, false);
    const right = bikeProfile.seconds(tile, 0, 0, 192, false);
    expect(left).toBeGreaterThan(right);
    expect(bikeProfile.seconds(tile, 0, 0, 128, false)).toBeGreaterThan(left);
  });

  it('pushes the bike where only walking is allowed', () => {
    expect(bikeProfile.seconds(road(ACCESS_WALK), 0, 0, -1, false)).toBeCloseTo((100 / (5.1 / 3.6)) * 1.5, 5);
  });

  it('knows the mode names', () => {
    expect(isTravelMode('drive')).toBe(true);
    expect(isTravelMode('fly')).toBe(false);
  });
});
