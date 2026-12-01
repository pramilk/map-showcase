import { bikeProfile } from './bikeProfile';
import { carProfile } from './carProfile';
import type { TravelProfile } from './TravelProfile';
import { walkProfile } from './walkProfile';

interface Mode {
  label: string;
  profile: TravelProfile;
  /** Longest straight-line distance between two points that is searched. */
  maxLegMetres: number;
}

export const TRAVEL_MODES = {
  walk: { label: 'Walk', profile: walkProfile, maxLegMetres: 40_000 },
  bike: { label: 'Bike', profile: bikeProfile, maxLegMetres: 80_000 },
  drive: { label: 'Drive', profile: carProfile, maxLegMetres: 150_000 },
} satisfies Record<string, Mode>;

export type TravelMode = keyof typeof TRAVEL_MODES;

export const isTravelMode = (value: unknown): value is TravelMode =>
  typeof value === 'string' && Object.hasOwn(TRAVEL_MODES, value);
