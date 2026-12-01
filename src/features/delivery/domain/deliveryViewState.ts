import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { DeliveryDraft } from './DeliveryDraft';
import { decodeDraft, encodeDraft } from './draftParams';

/** Everything needed to show the planner again as it was. */
export interface DeliveryViewState extends MapViewState {
  draft: DeliveryDraft;
}

export const EMPTY_VIEW: DeliveryViewState = {
  draft: new DeliveryDraft(),
  basemap: 'bright',
  camera: null,
};

export function decodeDeliveryView(fragment: string): DeliveryViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  return { draft: decodeDraft(params), ...decodeMapView(params) };
}

export function encodeDeliveryView({ draft, basemap, camera }: DeliveryViewState): string {
  const parts = encodeDraft(draft);
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
