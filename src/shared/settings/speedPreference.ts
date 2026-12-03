// How fast the viewer walks and cycles, for the whole site. Like the distance unit, it is a preference of the reader,
// kept in this browser and not in page addresses; the settings window in the header writes it (SettingsMenu.astro).
//
// Routes are searched at the usual speeds, and their times are then counted at the chosen ones: walking times scale
// exactly, as every street is walked at the one speed; cycling times very nearly, as only the short waits at turns and
// lights stay as they are. A time limit, as on the reach maps, is scaled the other way.
import { useSyncExternalStore } from 'react';

export const WALK_SPEEDS = {
  slow: { label: 'Slow', kmh: 4 },
  usual: { label: 'Usual', kmh: 5.1 },
  brisk: { label: 'Brisk', kmh: 6 },
} as const;
export const BIKE_SPEEDS = {
  easy: { label: 'Easy', kmh: 12 },
  usual: { label: 'Usual', kmh: 18 },
  fast: { label: 'Fast', kmh: 24 },
} as const;
export type WalkSpeed = keyof typeof WALK_SPEEDS;
export type BikeSpeed = keyof typeof BIKE_SPEEDS;

/** The speeds the routing data is searched at. */
export const USUAL_WALK_KMH = WALK_SPEEDS.usual.kmh;
export const USUAL_BIKE_KMH = BIKE_SPEEDS.usual.kmh;

export const WALK_SPEED_KEY = 'walk-speed';
export const BIKE_SPEED_KEY = 'bike-speed';
/** Sent on the window when either speed changes. */
export const SPEED_EVENT = 'speedchange';

export interface TravelSpeeds {
  walkKmh: number;
  bikeKmh: number;
}

export const USUAL_SPEEDS: TravelSpeeds = { walkKmh: USUAL_WALK_KMH, bikeKmh: USUAL_BIKE_KMH };

/** The last choices heard of on this page, for browsers that refuse storage. */
const heard: { walk?: WalkSpeed; bike?: BikeSpeed } = {};

if (typeof window !== 'undefined') {
  window.addEventListener(SPEED_EVENT, (event) => {
    const { detail } = event as CustomEvent<{ walk?: unknown; bike?: unknown }>;
    if (typeof detail?.walk === 'string' && Object.hasOwn(WALK_SPEEDS, detail.walk))
      heard.walk = detail.walk as WalkSpeed;
    if (typeof detail?.bike === 'string' && Object.hasOwn(BIKE_SPEEDS, detail.bike))
      heard.bike = detail.bike as BikeSpeed;
  });
}

function saved(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The speeds chosen, or the usual ones. The same object is returned while they stay the same. */
let last: TravelSpeeds = USUAL_SPEEDS;
export function readSpeeds(): TravelSpeeds {
  if (typeof window === 'undefined') return USUAL_SPEEDS;
  const walk = saved(WALK_SPEED_KEY) ?? heard.walk ?? 'usual';
  const bike = saved(BIKE_SPEED_KEY) ?? heard.bike ?? 'usual';
  const walkKmh = WALK_SPEEDS[walk as WalkSpeed]?.kmh ?? USUAL_WALK_KMH;
  const bikeKmh = BIKE_SPEEDS[bike as BikeSpeed]?.kmh ?? USUAL_BIKE_KMH;
  if (walkKmh !== last.walkKmh || bikeKmh !== last.bikeKmh) last = { walkKmh, bikeKmh };
  return last;
}

/** How much longer than at the usual speed a way of travelling takes at the chosen one; 1 for driving. */
export function paceOf(mode: string, speeds: TravelSpeeds): number {
  if (mode === 'walk') return USUAL_WALK_KMH / speeds.walkKmh;
  if (mode === 'bike') return USUAL_BIKE_KMH / speeds.bikeKmh;
  return 1;
}

function subscribe(changed: () => void) {
  // "storage" reports a change made in another tab.
  window.addEventListener(SPEED_EVENT, changed);
  window.addEventListener('storage', changed);
  return () => {
    window.removeEventListener(SPEED_EVENT, changed);
    window.removeEventListener('storage', changed);
  };
}

/** The speeds chosen under Settings, kept up to date. The pre-built page assumes the usual ones. */
export const useTravelSpeeds = (): TravelSpeeds => useSyncExternalStore(subscribe, readSpeeds, () => USUAL_SPEEDS);
