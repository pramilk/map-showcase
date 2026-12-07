// What a ride costs, read from the agencies' own fare files when the timetables are built (build/gtfsFares.ts), and
// what a trip costs from them: each ride's fare, with a transfer credit within a time after the first boarding, as the
// ORCA card gives in Seattle. These are estimates: they leave out passes, caps, peak fares and cash surcharges.

import type { Journey, RideLeg } from './journeys';
import type { TransitDay } from './transitDay';

/** Who is paying: the full fare, a young rider, or a senior, disabled or low-income rider with a reduced fare. */
export type FareCategory = 'adult' | 'youth' | 'reduced';
export const FARE_CATEGORIES: readonly FareCategory[] = ['adult', 'youth', 'reduced'];
export const FARE_CATEGORY_NAMES: Record<FareCategory, string> = {
  adult: 'Adult',
  youth: 'Youth',
  reduced: 'Reduced',
};

/** A fare for each kind of rider; null where the feed does not say. */
export type FareAmounts = Record<FareCategory, number | null>;

/** A service the fares are listed by: a line or kind of vehicle, and what one ride costs. */
export interface FareService {
  name: string;
  /** What one ride costs; for fares that depend on the stops, the cheapest and dearest adult fares. */
  fare: FareAmounts;
  /** Set where the adult fare depends on where you get on and off. */
  adultRange?: [number, number];
}

/** Everything the page needs to price a trip in a region. */
export interface FareTable {
  currency: string;
  /** How long after boarding a transfer is credited, in minutes. */
  transferMinutes: number;
  /** By route, as "<feed>:<id>": the fare for one ride. A null adult fare means it depends on the stops. */
  routes: Record<string, FareAmounts & { zones?: string }>;
  /** For fares that depend on the stops: the adult fare between two zones, by "<zones>|<from>|<to>". */
  pairs: Record<string, number>;
  /** The zone of a stop, as "<feed>:<id>", for those routes whose fares depend on it. */
  zoneOf: Record<string, string>;
  services: FareService[];
  /** Where each agency explains its fares. */
  links: { name: string; url: string }[];
}

/** What a trip costs for each kind of rider, leaving out any ride whose fare is not known, and whether none was left out. */
export interface JourneyFare {
  amounts: Record<FareCategory, number>;
  complete: boolean;
}

/** A fare table read from JSON, or null where it is not one: it comes over the network, so it is checked. */
export function parseFareTable(value: unknown): FareTable | null {
  if (typeof value !== 'object' || value === null) return null;
  const table = value as Partial<FareTable>;
  const isRecord = (each: unknown) => typeof each === 'object' && each !== null && !Array.isArray(each);
  if (
    typeof table.currency !== 'string' ||
    typeof table.transferMinutes !== 'number' ||
    !isRecord(table.routes) ||
    !isRecord(table.pairs) ||
    !isRecord(table.zoneOf) ||
    !Array.isArray(table.services) ||
    !Array.isArray(table.links)
  ) {
    return null;
  }
  return table as FareTable;
}

const rideRouteId = (day: TransitDay, leg: RideLeg) => day.routeIds[leg.routeIndex] ?? '';

/** One ride's fare, or null when it is not known. */
function rideFare(table: FareTable, leg: RideLeg, category: FareCategory, routeId: string): number | null {
  const route = table.routes[routeId];
  if (!route) return null;
  if (route.zones === undefined || category !== 'adult') return route[category];
  const from = table.zoneOf[leg.from.id ?? ''];
  const to = table.zoneOf[leg.to.id ?? ''];
  if (from === undefined || to === undefined) return null;
  return table.pairs[`${route.zones}|${from}|${to}`] ?? table.pairs[`${route.zones}|${to}|${from}`] ?? null;
}

/**
 * What a trip costs. A rider pays the highest fare of the rides within the transfer time of the first boarding, as a
 * transfer credit takes the fare already paid off the next; a ride after that time starts again.
 */
export function journeyFare(table: FareTable, day: TransitDay, journey: Journey): JourneyFare {
  const rides = journey.legs.filter((leg): leg is RideLeg => leg.kind === 'ride');
  const amounts: Record<FareCategory, number> = { adult: 0, youth: 0, reduced: 0 };
  let complete = true;
  for (const category of FARE_CATEGORIES) {
    let total = 0;
    let windowStart = Number.NEGATIVE_INFINITY;
    let paid = 0;
    for (const ride of rides) {
      const fare = rideFare(table, ride, category, rideRouteId(day, ride));
      if (fare === null) {
        complete = false;
        continue;
      }
      if (ride.depart - windowStart > table.transferMinutes * 60) {
        windowStart = ride.depart;
        paid = 0;
      }
      if (fare > paid) {
        total += fare - paid;
        paid = fare;
      }
    }
    amounts[category] = Math.round(total * 100) / 100;
  }
  return { amounts, complete };
}

/** "$3.00", "Free" for nothing, "$2.25" in the region's currency. */
export function formatFare(amount: number, currency: string): string {
  if (amount === 0) return 'Free';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}
