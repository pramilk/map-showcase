import type { Feature } from '../../../shared/geodata/geoGeometry';
import type { PopupContent } from '../../../shared/map/PopupContent';
import type { DistanceUnit } from '../../../shared/path/distanceUnits';
import { featureName, featureSize, shapeKind } from './describeFeature';

/** A popup is a glance: the list shows the rest. */
const MAX_ROWS = 8;
const MAX_VALUE_LENGTH = 80;

const written = (value: unknown) => (typeof value === 'string' ? value : (JSON.stringify(value) ?? 'null'));
const shortened = (text: string) => (text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH - 1)}…` : text);

/** What a feature is, for the popup over its shape: name, size or position, and its first properties. */
export function featurePopup(feature: Feature, index: number, unit: DistanceUnit): PopupContent {
  const title = featureName(feature, index);
  const rows: [string, string][] = [];
  const size = featureSize(feature, unit);
  if (size) rows.push([shapeKind(feature) === 'area' ? 'Area' : 'Length', size]);
  if (feature.geometry?.type === 'Point') {
    const [lon = 0, lat = 0] = feature.geometry.coordinates;
    rows.push(['Position', `${lat.toFixed(5)}, ${lon.toFixed(5)}`]);
  }
  // The name is the title already.
  const properties = Object.entries(feature.properties ?? {}).filter(([, value]) => value !== title);
  for (const [key, value] of properties.slice(0, MAX_ROWS)) rows.push([key, shortened(written(value))]);
  if (properties.length > MAX_ROWS) rows.push(['More', `${properties.length - MAX_ROWS} in the list`]);
  return { title, rows };
}
