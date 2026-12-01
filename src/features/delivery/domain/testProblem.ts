// Fixture for tests and benchmarks: places on a flat grid, driven at 10 m/s.
import { DEFAULT_SETTINGS, type DeliverySettings } from './DeliverySettings';
import type { RoutingProblem } from './RoutingProblem';
import type { StopRules } from './Stop';

export type Place = readonly [x: number, y: number];

export function testProblem(
  places: readonly Place[],
  stops: readonly StopRules[] = places.slice(1).map(() => ({})),
  settings: Partial<DeliverySettings> = {},
): RoutingProblem {
  const travel = places.map(([x, y]) =>
    places.map(([toX, toY]) => {
      const metres = Math.hypot(toX - x, toY - y);
      return { metres, seconds: metres / 10 };
    }),
  );
  return { stops, travel, settings: { ...DEFAULT_SETTINGS, ...settings } };
}
