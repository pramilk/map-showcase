import { carSeconds } from './carCost';
import { ACCESS_CAR } from './graphFormat';
import type { TravelProfile } from './TravelProfile';

export const carProfile: TravelProfile = { access: ACCESS_CAR, restrictions: ACCESS_CAR, seconds: carSeconds };
