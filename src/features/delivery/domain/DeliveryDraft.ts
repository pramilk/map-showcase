import type { LatLon } from '../../../shared/geo/LatLon';
import type { DeliveryJob } from './DeliveryPlan';
import { DEFAULT_SETTINGS, type DeliverySettings } from './DeliverySettings';
import type { Stop } from './Stop';

/** The run being put together: a start, stops and settings. Every change returns a new draft. */
export class DeliveryDraft {
  static readonly MAX_STOPS = 50;

  readonly start: LatLon | null;
  readonly stops: readonly Stop[];
  readonly settings: DeliverySettings;

  constructor(start: LatLon | null = null, stops: readonly Stop[] = [], settings = DEFAULT_SETTINGS) {
    this.start = start;
    this.stops = stops.slice(0, DeliveryDraft.MAX_STOPS);
    this.settings = settings;
  }

  get isFull(): boolean {
    return this.stops.length >= DeliveryDraft.MAX_STOPS;
  }

  /** Adds a place: the first is the start, later ones are stops. */
  add(point: LatLon, name?: string): DeliveryDraft {
    if (!this.start) return new DeliveryDraft(point, this.stops, this.settings);
    if (this.isFull) return this;
    return new DeliveryDraft(this.start, [...this.stops, { point, ...(name && { name }) }], this.settings);
  }

  withStart(start: LatLon | null): DeliveryDraft {
    return new DeliveryDraft(start, this.stops, this.settings);
  }

  /** Replaces what is given; `undefined` clears a rule. */
  updateStop(index: number, change: Partial<Stop>): DeliveryDraft {
    const stops = this.stops.map((stop, i) => (i === index ? { ...stop, ...change } : stop));
    return new DeliveryDraft(this.start, stops, this.settings);
  }

  /** Removes a stop. Rules that named a later stop still name the same one. */
  removeStop(index: number): DeliveryDraft {
    const stops = this.stops
      .filter((_, i) => i !== index)
      .map((stop) => {
        const { after } = stop;
        if (after === undefined || after < index) return stop;
        return { ...stop, after: after === index ? undefined : after - 1 };
      });
    return new DeliveryDraft(this.start, stops, this.settings);
  }

  withSettings(change: Partial<DeliverySettings>): DeliveryDraft {
    return new DeliveryDraft(this.start, this.stops, { ...this.settings, ...change });
  }

  /** What to plan, or null until there is a start and a stop. */
  job(): DeliveryJob | null {
    const { start, stops, settings } = this;
    if (!start || stops.length === 0) return null;
    // Names are for the page; leaving them out means renaming a stop does not plan again.
    return { start, stops: stops.map(({ name: _, ...stop }) => stop), settings };
  }
}
