// The viewer's choice of miles or kilometres, for the whole site. It is a preference of the reader, not part of what a
// page shows, so it is kept in this browser and not in page addresses. The settings window in the header writes it,
// with a script written into each page (components/SettingsMenu.astro); this is how tools read it.
import { DEFAULT_UNIT, type DistanceUnit, isDistanceUnit } from '../path/distanceUnits';

export const UNIT_STORAGE_KEY = 'distance-unit';
/** Sent on the window, with the unit as its detail, when the choice changes. */
export const UNIT_EVENT = 'unitchange';

/** The last choice heard of on this page, for browsers that refuse storage. */
let heard: DistanceUnit | undefined;

if (typeof window !== 'undefined') {
  window.addEventListener(UNIT_EVENT, (event) => {
    const { detail } = event as CustomEvent<unknown>;
    if (isDistanceUnit(detail)) heard = detail;
  });
}

export function readUnit(): DistanceUnit {
  try {
    const saved = window.localStorage.getItem(UNIT_STORAGE_KEY);
    return isDistanceUnit(saved) ? saved : DEFAULT_UNIT;
  } catch {
    return heard ?? DEFAULT_UNIT;
  }
}
