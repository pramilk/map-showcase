import { describe, expect, it } from 'vitest';
import { carSeconds, turnAngle } from './carCost';
import { EDGE_MOTORWAY, NODE_DEGREE_SHIFT, NODE_PASS_THROUGH, NODE_SIGNAL } from './graphFormat';
import { parseGraphTile } from './parseGraphTile';
import { encodeGraphTile } from './testing/encodeGraphTile';
import { STRAIGHT_ROAD } from './testing/straightRoad';

const tile = parseGraphTile(encodeGraphTile(STRAIGHT_ROAD));
const junction = 4 << NODE_DEGREE_SHIFT;

describe('car cost', () => {
  it('measures turn angles across the wrap', () => {
    expect(turnAngle(0, 64)).toBe(90);
    expect(turnAngle(0, 192)).toBe(-90);
    expect(turnAngle(250, 6)).toBeCloseTo(16.875);
  });

  it('is length over speed at the origin and at pass-through nodes', () => {
    expect(carSeconds(tile, junction, 0, -1, false)).toBe(10);
    expect(carSeconds(tile, NODE_PASS_THROUGH | NODE_SIGNAL, 0, 128, false)).toBe(10);
  });

  it('adds signal, turn and U-turn penalties', () => {
    const straight = carSeconds(tile, junction, 0, 0, false);
    expect(carSeconds(tile, junction | NODE_SIGNAL, 0, 0, false)).toBeCloseTo(straight + 2);
    // Leaving on bearing 0 after arriving on 64 is a left turn; after 128, a U-turn.
    expect(carSeconds(tile, junction, 0, 64, false)).toBeGreaterThan(straight);
    expect(carSeconds(tile, junction, 0, 128, false)).toBeGreaterThan(30);
  });

  it('charges nothing at a motorway junction', () => {
    const motorway = parseGraphTile(
      encodeGraphTile({
        ...STRAIGHT_ROAD,
        edges: STRAIGHT_ROAD.edges.map((edge) => ({ ...edge, flags: EDGE_MOTORWAY })),
      }),
    );
    expect(carSeconds(motorway, junction | NODE_SIGNAL, 0, 64, true)).toBe(10);
  });
});
