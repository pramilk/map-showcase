import type { RoutingProblem } from './RoutingProblem';

/** One stop on a timed route. Clock times are seconds after midnight of the day of departure. */
export interface Visit {
  stop: number;
  arrive: number;
  depart: number;
  waitSeconds: number;
  lateSeconds: number;
  driveSeconds: number;
  metres: number;
}

export interface RouteTotals {
  /** Back at the start, or leaving the last stop. */
  finish: number;
  driveSeconds: number;
  metres: number;
  lateSeconds: number;
  lateStops: number;
  /** Seconds after departure at which the priority stops are reached, averaged; 0 without any. */
  priorityArrival: number;
  /** Legs with no way by road. */
  missingLegs: number;
}

/** Drives the stops in this order and keeps time. */
export function walkRoute(
  { stops, travel, settings }: RoutingProblem,
  order: readonly number[],
  onVisit?: (visit: Visit) => void,
): RouteTotals {
  const departure = settings.departAt * 60;
  let clock = departure;
  let at = 0;
  let driveSeconds = 0;
  let metres = 0;
  let lateSeconds = 0;
  let lateStops = 0;
  let priorityArrivals = 0;
  let priorityStops = 0;
  let missingLegs = 0;

  const drive = (to: number) => {
    const leg = travel[at]![to];
    at = to;
    if (!leg) {
      missingLegs++;
      return null;
    }
    clock += leg.seconds;
    driveSeconds += leg.seconds;
    metres += leg.metres;
    return leg;
  };

  for (const index of order) {
    const stop = stops[index]!;
    const leg = drive(index + 1);
    const arrive = clock;
    const waitSeconds = stop.from === undefined ? 0 : Math.max(0, stop.from * 60 - arrive);
    const late = stop.to === undefined ? 0 : Math.max(0, arrive - stop.to * 60);
    if (late > 0) {
      lateSeconds += late;
      lateStops++;
    }
    if (stop.priority) {
      priorityArrivals += arrive - departure;
      priorityStops++;
    }
    clock += waitSeconds + (stop.serviceMinutes ?? settings.serviceMinutes) * 60;
    onVisit?.({
      stop: index,
      arrive,
      depart: clock,
      waitSeconds,
      lateSeconds: late,
      driveSeconds: leg?.seconds ?? 0,
      metres: leg?.metres ?? 0,
    });
  }
  if (settings.returnToStart && order.length > 0) drive(0);

  return {
    finish: clock,
    driveSeconds,
    metres,
    lateSeconds,
    lateStops,
    priorityArrival: priorityStops ? priorityArrivals / priorityStops : 0,
    missingLegs,
  };
}
