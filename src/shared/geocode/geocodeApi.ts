// What the page and the Worker agree on for looking up addresses.

export const GEOCODE_PATH = '/api/geocode';
export const SUGGEST_PATH = '/api/suggest';
export const REVERSE_PATH = '/api/reverse';
export const MAX_ADDRESS_LENGTH = 200;

export interface GeocodeMatch {
  /** The address as the service writes it. */
  address: string;
  lat: number;
  lon: number;
}

/** Where the visitor is looking and, if the browser already allows it, where they are: to rank suggestions near them. */
export interface SuggestHint {
  view?: { north: number; south: number; east: number; west: number } | undefined;
  location?: { lat: number; lon: number } | undefined;
  /** Only towns and cities are wanted, not street addresses. */
  places?: boolean | undefined;
}

/** An address or place offered while one is typed: only its name; its position is looked up once it is chosen. */
export interface AddressSuggestion {
  text: string;
}
