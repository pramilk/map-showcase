import { isTravelMode, TRAVEL_MODES, type TravelMode } from '../routing/travelModes';
import type { GeoPath } from './GeoPath';

/** How the points are joined: straight over the globe, or by road for a way of travelling. */
export type TravelChoice = 'line' | TravelMode;

export const TRAVEL_CHOICES = ['line', 'walk', 'bike', 'drive'] as const satisfies readonly TravelChoice[];

export const choiceLabel = (choice: TravelChoice) => (choice === 'line' ? 'Straight' : TRAVEL_MODES[choice].label);

export const isTravelChoice = (value: unknown): value is TravelChoice => value === 'line' || isTravelMode(value);

/** Road modes are only offered while every leg is short enough to search. */
export const choiceFits = (choice: TravelChoice, path: GeoPath) =>
  choice === 'line' || path.legs.every((leg) => leg.metres <= TRAVEL_MODES[choice].maxLegMetres);
