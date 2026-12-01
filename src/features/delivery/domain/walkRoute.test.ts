import { describe, expect, it } from 'vitest';
import { testProblem } from './testProblem';
import { type Visit, walkRoute } from './walkRoute';

const DEPART = 9 * 3600;

describe('walkRoute', () => {
  const places = [
    [0, 0],
    [600, 0],
    [1200, 0],
  ] as const;

  it('keeps time through driving, waiting, service and the way back', () => {
    const problem = testProblem(places, [{ from: 9 * 60 + 10 }, { serviceMinutes: 1 }]);
    const visits: Visit[] = [];
    const totals = walkRoute(problem, [0, 1], (visit) => visits.push(visit));
    expect(visits[0]).toMatchObject({ arrive: DEPART + 60, waitSeconds: 540, depart: DEPART + 600 + 300 });
    expect(visits[1]).toMatchObject({ arrive: DEPART + 960, depart: DEPART + 1020, lateSeconds: 0 });
    expect(totals).toMatchObject({ finish: DEPART + 1140, driveSeconds: 240, metres: 2400, lateStops: 0 });
  });

  it('counts lateness, priority arrivals and legs without a road', () => {
    const problem = testProblem(places, [{ to: 9 * 60 }, { priority: true }], { returnToStart: false });
    const travel = problem.travel.map((row) => row.slice());
    travel[1]![2] = null;
    const totals = walkRoute({ ...problem, travel }, [0, 1]);
    expect(totals).toMatchObject({ lateSeconds: 60, lateStops: 1, missingLegs: 1, priorityArrival: 360 });
  });
});
