import { describe, expect, it, vi } from 'vitest';
import { RouteError } from '../../../shared/routing/RouteError';
import { TravelMatrixBuilder } from '../../../shared/routing/TravelMatrixBuilder';
import { FixtureTiles } from '../../../shared/routing/testing/FixtureTiles';
import { ROAD_POINTS, STRAIGHT_ROAD } from '../../../shared/routing/testing/straightRoad';
import type { DeliveryProgress } from '../domain/DeliveryPlan';
import { DEFAULT_SETTINGS } from '../domain/DeliverySettings';
import { DeliveryPlanner } from './DeliveryPlanner';

const [start, middle, end] = ROAD_POINTS;
const settings = { ...DEFAULT_SETTINGS, returnToStart: false };
const leg = { line: [], metres: 100, seconds: 10 };
/** A few kilometres from the test road. */
const offRoad = { lat: start.lat + 0.05, lon: start.lon };

function planner(route = vi.fn(async () => leg)) {
  const matrix = new TravelMatrixBuilder(new FixtureTiles([STRAIGHT_ROAD]));
  return { route, planner: new DeliveryPlanner({ matrix, routes: { leg: route } }) };
}

const signal = new AbortController().signal;

describe('DeliveryPlanner', () => {
  it('orders the stops, finds the roads once and reports each phase', async () => {
    const { planner: delivery, route } = planner();
    const phases: DeliveryProgress[] = [];
    const job = { start, stops: [{ point: end }, { point: middle }], settings };
    const plan = await delivery.plan(job, signal, (progress) => phases.push(progress));
    expect(plan.visits.map((visit) => visit.stop)).toEqual([1, 0]);
    expect(plan.legs).toEqual([leg, leg]);
    expect([...new Set(phases.map((progress) => progress.phase))]).toEqual(['roads', 'order', 'drawing']);
    await delivery.plan(job, signal, () => {});
    expect(route).toHaveBeenCalledTimes(2);
  });

  it('works out the costs of the job it last planned, and no other', async () => {
    const { planner: delivery } = planner();
    const job = { start, stops: [{ point: end, priority: true }, { point: middle }], settings };
    expect(delivery.costs(job)).toEqual({ rules: null, priority: null });
    await delivery.plan(job, signal, () => {});
    expect(delivery.costs(job).priority).toMatchObject({ driveSeconds: expect.any(Number) });
    expect(delivery.costs({ ...job, start: middle })).toEqual({ rules: null, priority: null });
  });

  it('leaves out stops far from the start or from any road', async () => {
    const { planner: delivery } = planner();
    const stops = [{ point: { lat: 10, lon: 10 } }, { point: offRoad }, { point: end }];
    const plan = await delivery.plan({ start, stops, settings }, signal, () => {});
    expect(plan.leftOut).toEqual([
      { stop: 0, reason: 'tooFar' },
      { stop: 1, reason: 'noRoad' },
    ]);
    expect(plan.visits.map((visit) => visit.stop)).toEqual([2]);
  });

  it('counts the limit in a straight line from the start: 100 km is searched for, 160 km is left out', async () => {
    const { planner: delivery } = planner();
    // A degree of latitude is about 111 km. Neither place is on a road, so a place that is searched for is "noRoad".
    const stops = [
      { point: { lat: start.lat + 0.9, lon: start.lon } },
      { point: { lat: start.lat + 1.45, lon: start.lon } },
    ];
    const plan = await delivery.plan({ start, stops, settings }, signal, () => {});
    expect(plan.leftOut).toEqual([
      { stop: 0, reason: 'noRoad' },
      { stop: 1, reason: 'tooFar' },
    ]);
  });

  it('draws a straight line where only the detailed route fails', async () => {
    const { planner: delivery } = planner(vi.fn(async () => Promise.reject(new RouteError('No way.'))));
    const plan = await delivery.plan({ start, stops: [{ point: end }], settings }, signal, () => {});
    expect(plan.legs).toEqual([{ line: [start, end], seconds: 20, metres: 200 }]);
  });

  it('refuses a start away from any road, and stops when cancelled', async () => {
    const { planner: delivery } = planner();
    await expect(delivery.plan({ start: offRoad, stops: [], settings }, signal, () => {})).rejects.toThrow('start');
    const job = { start, stops: [{ point: end }], settings };
    await expect(delivery.plan(job, AbortSignal.abort(), () => {})).rejects.toThrow('abort');
  });
});
