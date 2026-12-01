import { useSyncExternalStore } from 'react';
import { DEFAULT_UNIT, type DistanceUnit } from '../path/distanceUnits';
import { readUnit, UNIT_EVENT } from './unitPreference';

function subscribe(changed: () => void) {
  // "storage" reports a change made in another tab.
  window.addEventListener(UNIT_EVENT, changed);
  window.addEventListener('storage', changed);
  return () => {
    window.removeEventListener(UNIT_EVENT, changed);
    window.removeEventListener('storage', changed);
  };
}

/** The unit chosen under Settings, kept up to date. The pre-built page assumes the default. */
export const useDistanceUnit = (): DistanceUnit => useSyncExternalStore(subscribe, readUnit, () => DEFAULT_UNIT);
