import type { LatLon } from '../../../shared/geo/LatLon';
import { formatPoint } from '../../../shared/url/formatPoint';
import type { DeliveryJob } from './DeliveryPlan';
import { DEFAULT_SETTINGS, type DeliverySettings } from './DeliverySettings';
import type { Stop } from './Stop';

/** The run being put together: a start, stops and settings. Every change returns a new draft. */
export class DeliveryDraft {
  static readonly MAX_STOPS = 50;

  readonly start: LatLon | null;
  readonly stops: readonly Stop[];
  readonly settings: DeliverySettings;
  /** The address or name of the start, when it was given one. */
  readonly startName: string | undefined;

  constructor(
    start: LatLon | null = null,
    stops: readonly Stop[] = [],
    settings = DEFAULT_SETTINGS,
    startName?: string | undefined,
  ) {
    this.start = start;
    this.stops = stops.slice(0, DeliveryDraft.MAX_STOPS);
    this.settings = settings;
    this.startName = start ? startName : undefined;
  }

  get isFull(): boolean {
    return this.stops.length >= DeliveryDraft.MAX_STOPS;
  }

  /** Adds a place: the first is the start, later ones are stops. */
  add(point: LatLon, name?: string, priority?: boolean): DeliveryDraft {
    if (!this.start) return new DeliveryDraft(point, this.stops, this.settings, name);
    if (this.isFull) return this;
    const stop = { point, ...(name && { name }), ...(priority && { priority }) };
    return this.#with([...this.stops, stop]);
  }

  /** Moves the start, keeping its name, or removes it. */
  withStart(start: LatLon | null): DeliveryDraft {
    return new DeliveryDraft(start, this.stops, this.settings, this.startName);
  }

  /** Names the start. */
  withStartName(name: string): DeliveryDraft {
    return new DeliveryDraft(this.start, this.stops, this.settings, name);
  }

  /** Gives places without a name the one remembered for their position. */
  withNames(names: ReadonlyMap<string, string>): DeliveryDraft {
    const stops = this.stops.map((stop) => {
      const name = stop.name ?? names.get(formatPoint(stop.point));
      return name ? { ...stop, name } : stop;
    });
    const startName = this.startName ?? (this.start ? names.get(formatPoint(this.start)) : undefined);
    return new DeliveryDraft(this.start, stops, this.settings, startName);
  }

  /** Gives each of these stops what is given; `undefined` clears an option. */
  updateStops(indices: readonly number[], change: Partial<Stop>): DeliveryDraft {
    return this.#with(this.stops.map((stop, i) => (indices.includes(i) ? { ...stop, ...change } : stop)));
  }

  /** Takes every option off these stops, or off all of them; places and names stay. */
  clearOptions(indices?: readonly number[]): DeliveryDraft {
    return this.#with(
      this.stops.map((stop, i) =>
        !indices || indices.includes(i) ? { point: stop.point, ...(stop.name && { name: stop.name }) } : stop,
      ),
    );
  }

  /**
   * Lists the stops in this order (their present indices) and keeps to it. Rules that name a stop still name the
   * same one.
   */
  arrange(order: readonly number[]): DeliveryDraft {
    const stops = order.flatMap((index) => {
      const stop = this.stops[index];
      if (!stop) return [];
      return [stop.after === undefined ? stop : { ...stop, after: order.indexOf(stop.after) }];
    });
    return this.#with(stops, { ...this.settings, keepOrder: true });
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
    return this.#with(stops);
  }

  withSettings(change: Partial<DeliverySettings>): DeliveryDraft {
    return this.#with(this.stops, { ...this.settings, ...change });
  }

  /** What to plan, or null until there is a start and a stop. */
  job(): DeliveryJob | null {
    const { start, stops, settings } = this;
    if (!start || stops.length === 0) return null;
    // Names are for the page; leaving them out means renaming a stop does not plan again.
    return { start, stops: stops.map(({ name: _, ...stop }) => stop), settings };
  }

  #with(stops: readonly Stop[], settings = this.settings): DeliveryDraft {
    return new DeliveryDraft(this.start, stops, settings, this.startName);
  }
}
