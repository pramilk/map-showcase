// The page address: from=lat,lon.
import type { LatLon } from '../../../shared/geo/LatLon';
import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { formatPoint } from '../../../shared/url/formatPoint';

export interface AntipodeViewState {
  from: LatLon | null;
}

export const EMPTY_ANTIPODE: AntipodeViewState = { from: null };

export const decodeAntipodeView = (fragment: string): AntipodeViewState => ({
  from: parseLatLon(new URLSearchParams(fragment.replace(/^#/, '')).get('from') ?? ''),
});

export const encodeAntipodeView = ({ from }: AntipodeViewState): string => (from ? `from=${formatPoint(from)}` : '');
