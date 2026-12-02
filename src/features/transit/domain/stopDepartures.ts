// What leaves a stop: each route and direction that calls there, with its next few departures after a time. The trips
// of a pattern sit together in the day's file, in the order they leave, so each pattern's trips are a range.

import type { TransitDay } from './transitDay';

export interface StopLine {
  route: number;
  headsign: string;
  /** Seconds after midnight. */
  times: number[];
}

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

  /** Up to `count` departures of each route and direction from `stop` at or after `from`, soonest line first. */
  at(stop: number, from: number, count = 3): StopDeparturesAnswer {
    const { day } = this;
    const lines = new Map<string, StopLine>();
    for (let i = this.#stopStart[stop]!; i < this.#stopStart[stop + 1]!; i++) {
      const pattern = this.#stopPattern[i]!;
      const position = this.#stopPosition[i]!;
      // The last stop of a pattern is where it ends: nothing leaves from there.
      if (position === day.patternStart[pattern + 1]! - day.patternStart[pattern]! - 1) continue;
      for (let t = this.#patternTrips[pattern]!; t < this.#patternTrips[pattern + 1]!; t++) {
        const leaves = day.tripStart[t]! + day.times[2 * (day.timeStart[t]! + position) + 1]!;
        if (leaves < from) continue;
        const route = day.tripRoute[t]!;
        const headsign = day.headsigns[day.tripHeadsign[t]!] ?? '';
        const key = `${route}/${headsign}`;
        let line = lines.get(key);
        if (!line) {
          line = { route, headsign, times: [] };
          lines.set(key, line);
        }
        line.times.push(leaves);
      }
    }
    const result = [...lines.values()].map((line) => ({
      ...line,
      times: line.times.sort((a, b) => a - b).slice(0, count),
    }));
    result.sort((a, b) => (a.times[0] ?? 0) - (b.times[0] ?? 0));
    return { name: day.stopNames[stop] ?? '', lines: result };
  }
}
