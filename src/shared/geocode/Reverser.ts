import type { LatLon } from '../geo/LatLon';
import { REVERSE_PATH } from './geocodeApi';

/** Finds the address at a position. */
export interface Reverser {
  /** The street address there, or null when there is none or the service cannot be reached: a pin is never held up. */
  addressAt(point: LatLon): Promise<string | null>;
  /** The town or city, with its state, such as "Auburn, WA", or null. The position is rounded to about a kilometre. */
  placeAt(point: LatLon): Promise<string | null>;
}

/** Asks this site's Worker, which asks Bing Maps. */
export class WorkerReverser implements Reverser {
  readonly #send: typeof fetch;
  /** Set once the Worker says it has no key, so the page stops asking. */
  #unavailable = false;

  constructor(send: typeof fetch = (input, init) => fetch(input, init)) {
    this.#send = send;
  }

  addressAt({ lat, lon }: LatLon): Promise<string | null> {
    return this.#ask({ lat, lon });
  }

  placeAt({ lat, lon }: LatLon): Promise<string | null> {
    // A town needs no more than this, and less of where someone is looking is sent.
    return this.#ask({ lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, kind: 'place' });
  }

  async #ask(request: { lat: number; lon: number; kind?: 'place' }): Promise<string | null> {
    if (this.#unavailable) return null;
    try {
      // In the body, so that a position never appears in a web address.
      const response = await this.#send(REVERSE_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (response.status === 503) this.#unavailable = true;
      if (!response.ok) return null;
      return ((await response.json()) as { address: string | null }).address;
    } catch {
      return null;
    }
  }
}
