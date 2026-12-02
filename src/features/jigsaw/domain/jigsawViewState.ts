// The page address: n=120 for the number of pieces, turn=1 for pieces scattered turned, with the map view: base and map.
import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { PIECE_COUNTS } from './cutting';

export interface JigsawViewState extends MapViewState {
  pieces: number;
  /** Whether the pieces are scattered turned, to be turned the right way up as well as placed. */
  turned: boolean;
}

export const DEFAULT_PIECES = 60;
export const EMPTY_JIGSAW: JigsawViewState = { pieces: DEFAULT_PIECES, turned: false, basemap: 'bright', camera: null };

export function decodeJigsawView(fragment: string): JigsawViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const asked = Number(params.get('n'));
  const pieces = (PIECE_COUNTS as readonly number[]).includes(asked) ? asked : DEFAULT_PIECES;
  return { pieces, turned: params.get('turn') === '1', ...decodeMapView(params) };
}

export function encodeJigsawView({ pieces, turned, basemap, camera }: JigsawViewState): string {
  const parts: string[] = [];
  if (pieces !== DEFAULT_PIECES) parts.push(`n=${pieces}`);
  if (turned) parts.push('turn=1');
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
