import { TRAVEL_MODES, type TravelMode } from '../../../shared/routing/travelModes';

interface ReachStyle {
  /** Edge of a grid cell, metres: coarser where the area is larger, which keeps the work about the same. */
  cellMetres: number;
  /** A generous speed, for fetching the road tiles the search is likely to need before it asks. */
  likelyMetresPerSecond: number;
  /** Of the outline and fill. */
  color: string;
}

export const REACH_STYLES: Record<TravelMode, ReachStyle> = {
  walk: { cellMetres: 40, likelyMetresPerSecond: 1.4, color: '#1a7f4b' },
  bike: { cellMetres: 80, likelyMetresPerSecond: 4.5, color: '#8a5a00' },
  drive: { cellMetres: 120, likelyMetresPerSecond: 15, color: '#b5322e' },
};

/** In the order shown, and calculated: the quickest first. */
export const REACH_MODES = Object.keys(TRAVEL_MODES) as TravelMode[];

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 30;
export const DEFAULT_MINUTES = 15;
