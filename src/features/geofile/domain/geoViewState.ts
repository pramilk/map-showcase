// The viewer in the page address:
//   ex=flight   or   data=…&fmt=wkt, with swap=1&fix=1&dec=6&out=kml&u=km&base=…&map=…

import { GEO_EXAMPLES } from '../../../shared/geodata/geoExamples';
import { DEFAULT_TRANSFORM, type TransformOptions } from '../../../shared/geodata/geoGeometry';
import { type GeoFormat, isGeoFormat } from '../../../shared/geodata/geoReaders';
import { type GeoOutputFormat, isGeoOutputFormat } from '../../../shared/geodata/geoWriters';
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { DEFAULT_UNIT, type DistanceUnit, isDistanceUnit } from '../../../shared/path/distanceUnits';

/** Data up to this long is kept in the address; longer data would make links that break. */
export const MAX_LINKED_LENGTH = 2000;
const MAX_DECIMALS = 10;

export interface GeoViewState extends MapViewState {
  text: string;
  format: GeoFormat | 'auto';
  fixes: TransformOptions;
  output: GeoOutputFormat;
  unit: DistanceUnit;
}

export const EMPTY_GEO: GeoViewState = {
  text: '',
  format: 'auto',
  fixes: DEFAULT_TRANSFORM,
  output: 'geojson',
  unit: DEFAULT_UNIT,
  basemap: 'bright',
  camera: null,
};

const exampleOf = (text: string) => GEO_EXAMPLES.find((example) => example.text === text);

export function decodeGeoView(fragment: string): GeoViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const format = params.get('fmt');
  const output = params.get('out');
  const unit = params.get('u');
  const decimals = params.has('dec') ? Number(params.get('dec')) : Number.NaN;
  const example = GEO_EXAMPLES.find((candidate) => candidate.id === params.get('ex'));
  return {
    text: example?.text ?? params.get('data') ?? '',
    format: isGeoFormat(format) ? format : 'auto',
    fixes: {
      swap: params.get('swap') === '1',
      repair: params.get('fix') === '1',
      decimals: Number.isInteger(decimals) && decimals >= 0 && decimals <= MAX_DECIMALS ? decimals : null,
    },
    output: isGeoOutputFormat(output) ? output : 'geojson',
    unit: isDistanceUnit(unit) ? unit : DEFAULT_UNIT,
    ...decodeMapView(params),
  };
}

export function encodeGeoView({ text, format, fixes, output, unit, basemap, camera }: GeoViewState): string {
  const params = new URLSearchParams();
  const example = exampleOf(text);
  if (example) params.set('ex', example.id);
  else if (text && text.length <= MAX_LINKED_LENGTH) params.set('data', text);
  if (format !== 'auto') params.set('fmt', format);
  if (fixes.swap) params.set('swap', '1');
  if (fixes.repair) params.set('fix', '1');
  if (fixes.decimals !== null) params.set('dec', String(fixes.decimals));
  if (output !== 'geojson') params.set('out', output);
  if (unit !== DEFAULT_UNIT) params.set('u', unit);
  return [params.toString(), ...encodeMapView({ basemap, camera })].filter(Boolean).join('&');
}
