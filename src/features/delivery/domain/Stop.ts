import type { LatLon } from '../../../shared/geo/LatLon';

/** What the driver asks of one delivery. Times are minutes after midnight. */
export interface StopRules {
  /** Serve early when it does not cost too much driving. */
  priority?: boolean | undefined;
  /** Before all others, after all others, or at this visit number (1 is the first). */
  place?: 'first' | 'last' | number | undefined;
  /** Index of a stop that must be visited before this one. */
  after?: number | undefined;
  /** Arriving earlier means waiting. */
  from?: number | undefined;
  /** Arriving later is late. */
  to?: number | undefined;
  /** Minutes spent here; the shared setting when left out. */
  serviceMinutes?: number | undefined;
}

export interface Stop extends StopRules {
  point: LatLon;
  name?: string | undefined;
}

/** Whether anything has been asked of this stop beyond visiting it. */
export const hasOptions = ({ priority, place, after, from, to, serviceMinutes }: StopRules): boolean =>
  [priority, place, after, from, to, serviceMinutes].some((option) => option !== undefined && option !== false);
