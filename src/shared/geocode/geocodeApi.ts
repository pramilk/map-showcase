// What the page and the Worker agree on for looking up addresses.

export const GEOCODE_PATH = '/api/geocode';
export const SUGGEST_PATH = '/api/suggest';
export const MAX_ADDRESS_LENGTH = 200;

export interface GeocodeMatch {
  /** The address as the service writes it. */
  address: string;
  lat: number;
  lon: number;
}

/** An address or place offered while one is typed: only its name; its position is looked up once it is chosen. */
export interface AddressSuggestion {
  text: string;
}
