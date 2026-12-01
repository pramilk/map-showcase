import type { DistanceUnit } from '../../path/distanceUnits';
import { UNIT_EVENT, UNIT_STORAGE_KEY } from '../unitPreference';

/** What the settings window does when a unit is chosen. */
export function chooseUnit(unit: DistanceUnit): void {
  try {
    window.localStorage.setItem(UNIT_STORAGE_KEY, unit);
  } catch {
    // As in the window: the page still hears of the choice.
  }
  window.dispatchEvent(new CustomEvent(UNIT_EVENT, { detail: unit }));
}
