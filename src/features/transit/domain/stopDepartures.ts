// What leaves a stop: each route and direction that calls there, with its next few departures after a time. The trips
// of a pattern sit together in the day's file, in the order they leave, so each pattern's trips are a range.

import type { LiveTime } from './liveMatch';
import type { TransitDay } from './transitDay';

export interface StopLine {
  route: number;
  headsign: string;
  /** Seconds after midnight. */
  times: number[];
  /** With live data: how late each departure is, in seconds, or null for one with no live data, by the timetable. */
  late?: (number | null)[];
}

/** With live data, trips up to this late are still looked for: due after the time asked, though timetabled before. */
const LATEST_SECONDS = 45 * 60;

export interface StopDeparturesAnswer {
  name: string;
  lines: StopLine[];
}

export class StopDepartures {
  /** Stop s is position stopPosition[i] of pattern stopPattern[i], for i in stopStart[s] .. stopStart[s + 1]. */
  readonly #stopStart: Uint32Array;
  readonly #stopPattern: Uint32Array;
  readonly #stopPosition: Uint32Array;
  /** The trips of pattern p are patternTrips[p] .. patternTrips[p + 1]. */
  readonly #patternTrips: Uint32Array;

  constructor(readonly day: TransitDay) {
    const stops = day.stopNames.length;
    const patterns = day.patternStart.length - 1;
    const counts = new Uint32Array(stops + 1);
    for (let i = 0; i < day.patternStops.length; i++) counts[(day.patternStops[i] as number) + 1]!++;
    for (let s = 0; s < stops; s++) counts[s + 1]! += counts[s]!;
    this.#stopStart = counts.slice();
    this.#stopPattern = new Uint32Array(day.patternStops.length);
    this.#stopPosition = new Uint32Array(day.patternStops.length);
    const next = counts.slice();
    for (let p = 0; p < patterns; p++) {
      for (let i = day.patternStart[p]!; i < day.patternStart[p + 1]!; i++) {
        const slot = next[day.patternStops[i]!]!++;
        this.#stopPattern[slot] = p;
        this.#stopPosition[slot] = i - day.patternStart[p]!;
      }
    }
    this.#patternTrips = new Uint32Array(patterns + 1);
    for (let t = 0; t < day.tripPattern.length; t++) this.#patternTrips[day.tripPattern[t]! + 1]!++;
    for (let p = 0; p < patterns; p++) this.#patternTrips[p + 1]! += this.#patternTrips[p]!;
  }

  /**
   * Up to `count` departures of each route and direction from `stop` at or after `from`, soonest line first. Given
   * live times by trip, those trips leave when they are now due, and those gone or cancelled are left out.
   */
  at(stop: number, from: number, count = 3, live?: ReadonlyMap<number, LiveTime>): StopDeparturesAnswer {
    const { day } = this;
    const lines = new Map<
      string,
      { route: number; headsign: string; calls: { time: number; late: number | null }[] }
    >();
    const earliest = live ? from - LATEST_SECONDS : from;
    for (let i = this.#stopStart[stop]!; i < this.#stopStart[stop + 1]!; i++) {
      const pattern = this.#stopPattern[i]!;
      const position = this.#stopPosition[i]!;
      // The last stop of a pattern is where it ends: nothing leaves from there.
      if (position === day.patternStart[pattern + 1]! - day.patternStart[pattern]! - 1) continue;
      for (let t = this.#patternTrips[pattern]!; t < this.#patternTrips[pattern + 1]!; t++) {
        const leaves = day.tripStart[t]! + day.times[2 * (day.timeStart[t]! + position) + 1]!;
        if (leaves < earliest) continue;
        const now = live?.get(t);
        if (now === 'gone') continue;
        const time = now ? now.time : leaves;
        if (time < from) continue;
        const route = day.tripRoute[t]!;
        const headsign = day.headsigns[day.tripHeadsign[t]!] ?? '';
        const key = `${route}/${headsign}`;
        let line = lines.get(key);
        if (!line) {
          line = { route, headsign, calls: [] };
          lines.set(key, line);
        }
        line.calls.push({ time, late: now ? now.late : null });
      }
    }
    const result = [...lines.values()].map(({ route, headsign, calls }) => {
      const next = calls.sort((a, b) => a.time - b.time).slice(0, count);
      return {
        route,
        headsign,
        times: next.map((call) => call.time),
        ...(live && { late: next.map((call) => call.late) }),
      };
    });
    result.sort((a, b) => (a.times[0] ?? 0) - (b.times[0] ?? 0));
    return { name: day.stopNames[stop] ?? '', lines: result };
  }
}
