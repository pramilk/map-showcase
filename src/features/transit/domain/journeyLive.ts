import type { Journey, RideLeg } from './journeys';
import type { LiveTime } from './liveMatch';
import type { TransitDay } from './transitDay';

/** The first ride of a journey: the one a rider waits for. */
export const firstRide = (journey: Journey): RideLeg | undefined =>
  journey.legs.find((leg): leg is RideLeg => leg.kind === 'ride');

/**
 * Marks the first ride of each journey with what live data says of its trip: how late it is, or that it is cancelled
 * or has gone. `dueAt` gives, for a stop, when each trip with live data is now due there. The trip is the one on the
 * ride's route that was scheduled to leave the stop at the ride's time.
 */
export function markLive(
  journeys: readonly Journey[],
  day: Pick<TransitDay, 'stopIds' | 'tripRoute'>,
  dueAt: (stop: number) => ReadonlyMap<number, LiveTime>,
): void {
  for (const journey of journeys) {
    const ride = firstRide(journey);
    if (!ride?.from.id) continue;
    const stop = day.stopIds.indexOf(ride.from.id);
    if (stop < 0) continue;
    for (const [trip, due] of dueAt(stop)) {
      if (day.tripRoute[trip] !== ride.routeIndex) continue;
      if (due === 'gone') continue;
      if (due.time - due.late !== ride.depart) continue;
      ride.live = { late: due.late };
      break;
    }
  }
}
