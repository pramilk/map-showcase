// The page address: p=robinson, vs=mercator, c=lon,lat, tissot=1, grid=0.
import { DEFAULT_PROJECTION_ID, projectionById } from '../../../shared/projections/mapProjections';

export interface ProjectionViewState {
  id: string;
  /** A second projection to compare with, drawn below. */
  compare: string | null;
  /** Where the middle of the map is, [lon, lat]. */
  centre: [number, number];
  tissot: boolean;
  graticule: boolean;
}

export const EMPTY_PROJECTION: ProjectionViewState = {
  id: DEFAULT_PROJECTION_ID,
  compare: null,
  centre: [0, 0],
  tissot: false,
  graticule: true,
};

const wholeDegrees = (text: string | undefined, limit: number) => {
  const value = Math.round(Number(text));
  return Number.isFinite(value) && Math.abs(value) <= limit ? value : 0;
};

export function decodeProjectionView(fragment: string): ProjectionViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const [lon, lat] = (params.get('c') ?? '0,0').split(',');
  const compare = params.get('vs') ?? '';
  return {
    id: projectionById(params.get('p') ?? '')?.id ?? DEFAULT_PROJECTION_ID,
    compare: projectionById(compare)?.id ?? null,
    centre: [wholeDegrees(lon, 180), wholeDegrees(lat, 90)],
    tissot: params.get('tissot') === '1',
    graticule: params.get('grid') !== '0',
  };
}

export function encodeProjectionView({ id, compare, centre, tissot, graticule }: ProjectionViewState): string {
  const parts: string[] = [];
  if (id !== DEFAULT_PROJECTION_ID) parts.push(`p=${id}`);
  if (compare) parts.push(`vs=${compare}`);
  if (centre[0] || centre[1]) parts.push(`c=${centre[0]},${centre[1]}`);
  if (tissot) parts.push('tissot=1');
  if (!graticule) parts.push('grid=0');
  return parts.join('&');
}
