import type { PopupContent } from '../../../shared/map/PopupContent';
import type { DistanceUnit } from '../../../shared/path/distanceUnits';
import { formatHeight } from '../../../shared/path/formatHeight';

/** The popup for a place under the pointer. The data has sea-floor depths too, which are said as such. */
export function describePlaceHeight(metres: number, unit: DistanceUnit): PopupContent {
  return {
    title: 'Elevation',
    rows: [metres < 0 ? ['Below sea level', formatHeight(-metres, unit)] : ['Height', formatHeight(metres, unit)]],
  };
}
