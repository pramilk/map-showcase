import { type Feature, type GeometryType, geometryArea, geometryLength } from '../../../shared/geodata/geoGeometry';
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

/** What a geometry is, as people say it. */
export type ShapeKind = 'point' | 'line' | 'area' | 'group' | 'none';

const KINDS: Record<GeometryType, ShapeKind> = {
  Point: 'point',
  MultiPoint: 'point',
  LineString: 'line',
  MultiLineString: 'line',
  Polygon: 'area',
  MultiPolygon: 'area',
  GeometryCollection: 'group',
};

export const shapeKind = ({ geometry }: Feature): ShapeKind => (geometry ? KINDS[geometry.type] : 'none');

/** "7 points, 1 area": the features counted by what they are. */
export function describeKinds(typeCounts: Partial<Record<GeometryType, number>>): string {
  const counts = new Map<ShapeKind, number>();
  for (const [type, n] of Object.entries(typeCounts) as [GeometryType, number][]) {
    counts.set(KINDS[type], (counts.get(KINDS[type]) ?? 0) + n);
  }
  return [...counts].map(([kind, n]) => `${n.toLocaleString('en-US')} ${n === 1 ? kind : `${kind}s`}`).join(', ');
}

/** A line's length or an area's size; nothing for points, which have neither. */
export function featureSize({ geometry }: Feature, unit: DistanceUnit): string {
  if (!geometry) return 'no shape';
  const area = geometryArea(geometry);
  if (area > 0) return formatArea(area, unit);
  const length = geometryLength(geometry);
  return length > 0 ? formatDistance(length, unit) : '';
}
