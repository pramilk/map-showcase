import { parseLatLon } from '../geo/parseLatLon';
import type { SavedPlace } from './SavedPlace';

const MAX_MATCHES = 5;
const MIN_TYPED = 2;

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
const hasLetters = (text: string) => /\p{L}/u.test(text);

/** Whether this is a position being typed, not an address or a name. */
const isPosition = (text: string) =>
  (!hasLetters(text) && /[.,;-]/.test(text)) || parseLatLon(text.split(/[,;\s]+/, 2).join(',')) !== null;

/** Whether what is typed so far could be an address or a place: long enough, with letters, and not a position. */
export const isAddressLike = (typed: string) => {
  const query = typed.trim();
  return query.length >= MIN_TYPED && hasLetters(query) && !isPosition(query);
};

/**
 * The saved places whose address or name has a word beginning with each word typed so far, in any order. Positions are
 * neither searched for nor offered.
 */
export function matchSavedPlaces(places: readonly SavedPlace[], typed: string): SavedPlace[] {
  const query = typed.trim();
  if (query.length < MIN_TYPED || isPosition(query)) return [];
  const wanted = words(query);
  if (wanted.length === 0) return [];
  return places
    .filter(({ name }) => {
      if (!hasLetters(name)) return false;
      const have = words(name);
      return wanted.every((word) => have.some((candidate) => candidate.startsWith(word)));
    })
    .slice(0, MAX_MATCHES);
}
