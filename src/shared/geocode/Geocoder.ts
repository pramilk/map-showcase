import type { GeocodeMatch } from './geocodeApi';

/** Turns an address into places. */
export interface Geocoder {
  /** Best first; empty when the address is not found. Rejects when the lookup itself fails. */
  search(address: string): Promise<GeocodeMatch[]>;
}
