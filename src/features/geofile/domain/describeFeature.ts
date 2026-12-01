import { countPositions, type Feature, geometryArea, geometryLength } from '../../../shared/geodata/geoGeometry';
import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';
import { formatArea } from '../../../shared/path/formatArea';

const NAME_KEYS = ['name', 'Name', 'NAME', 'title', 'label'];

/** What to call a feature: a name-like property, else its id, else its number. */
export function featureName(feature: Feature, index: number): string {
  for (const key of NAME_KEYS) {
    const value = feature.properties?.[key];
    if (typeof value === 'string' && value.trim() !== '') return value;
    if (typeof value === 'number') return String(value);
  }
  return feature.id === undefined ? `Feature ${index + 1}` : String(feature.id);
}

/** "Polygon · 12 positions · 4.20 sq mi". */
export function describeFeature({ geometry }: Feature, unit: DistanceUnit): string {
  if (!geometry) return 'No geometry';
  const positions = countPositions(geometry);
  const area = geometryArea(geometry);
  const length = geometryLength(geometry);
  const size = area > 0 ? formatArea(area, unit) : length > 0 ? formatDistance(length, unit) : '';
  return [geometry.type, `${positions.toLocaleString('en-US')} ${positions === 1 ? 'position' : 'positions'}`, size]
    .filter(Boolean)
    .join(' · ');
}
