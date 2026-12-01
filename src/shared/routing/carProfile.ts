import { carSeconds } from './carCost';
import { ACCESS_CAR } from './graphFormat';
import type { TravelProfile } from './TravelProfile';

export const carProfile: TravelProfile = {
  access: ACCESS_CAR,
  restrictions: ACCESS_CAR,
  // Just above the highest US speed limit, 85 mph.
  maxMetresPerSecond: 140 / 3.6,
  seconds: carSeconds,
};
