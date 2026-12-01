import type { Geocoder } from './Geocoder';
import { GEOCODE_PATH, type GeocodeMatch, MAX_ADDRESS_LENGTH } from './geocodeApi';

/** Looks addresses up through this site's Worker, which asks the US Census Bureau. */
export class WorkerGeocoder implements Geocoder {
  readonly #send: typeof fetch;

  constructor(send: typeof fetch = (input, init) => fetch(input, init)) {
    this.#send = send;
  }

  async search(address: string): Promise<GeocodeMatch[]> {
    // In the body, so that addresses never appear in a web address.
    const response = await this.#send(GEOCODE_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ address: address.slice(0, MAX_ADDRESS_LENGTH) }),
    });
    if (!response.ok) throw new Error('Addresses cannot be looked up just now. Try again, or click the map.');
    return ((await response.json()) as { matches: GeocodeMatch[] }).matches;
  }
}
