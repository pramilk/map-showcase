import { decodeMapView, encodeMapView, type MapViewState } from '../../../shared/map/mapViewParams';
import { DEFAULT_UNIT, type DistanceUnit, isDistanceUnit } from '../../../shared/path/distanceUnits';
import { DeliveryDraft } from './DeliveryDraft';
import { decodeDraft, encodeDraft } from './draftParams';

/** Everything needed to show the planner again as it was. */
export interface DeliveryViewState extends MapViewState {
  draft: DeliveryDraft;
  unit: DistanceUnit;
}

export const EMPTY_VIEW: DeliveryViewState = {
  draft: new DeliveryDraft(),
  unit: DEFAULT_UNIT,
  basemap: 'bright',
  camera: null,
};

export function decodeDeliveryView(fragment: string): DeliveryViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const unit = params.get('u');
  return { draft: decodeDraft(params), unit: isDistanceUnit(unit) ? unit : DEFAULT_UNIT, ...decodeMapView(params) };
}

export function encodeDeliveryView({ draft, unit, basemap, camera }: DeliveryViewState): string {
  const parts = encodeDraft(draft);
  if (unit !== DEFAULT_UNIT) parts.push(`u=${unit}`);
  parts.push(...encodeMapView({ basemap, camera }));
  return parts.join('&');
}
