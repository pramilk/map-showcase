// What the planner draws on the map and says when the route is pointed at.
import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { PRIORITY_MARK } from '../../../shared/map/numberBadge';
import type { PopupContent } from '../../../shared/map/PopupContent';
import { routeOverlay } from '../../../shared/map/routeOverlay';
import { nearestOnPath } from '../../../shared/path/alongPath';
import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';
import { formatDuration } from '../../../shared/path/formatDuration';
import { formatClock } from '../domain/clockTime';
import type { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { stopLabels, stopName } from '../domain/stopText';

export function deliveryOverlay(draft: DeliveryDraft, plan: DeliveryPlan | null): MapOverlay {
  const labels = stopLabels(draft.stops, plan);
  const pins = draft.stops.map(({ point, priority }, index) => ({
    point,
    label: `${labels[index] ?? index + 1}${priority ? PRIORITY_MARK : ''}`,
  }));
  return routeOverlay(
    plan?.legs.map((leg) => leg.line) ?? [],
    draft.start ? [{ point: draft.start, label: 'S' }, ...pins] : pins,
  );
}

/** The popup for the leg of the route nearest a point, or null. */
export function legPopup(
  draft: DeliveryDraft,
  plan: DeliveryPlan,
  pointer: LatLon,
  unit: DistanceUnit,
): (PopupContent & { point: LatLon }) | null {
  const position = nearestOnPath(plan.legs, pointer);
  const leg = position && plan.legs[position.leg];
  if (!position || !leg) return null;
  const visit = plan.visits[position.leg];
  const stop = visit && draft.stops[visit.stop];
  return {
    point: position.point,
    title: stop ? `To ${position.leg + 1}. ${stopName(stop)}` : 'Back to the start',
    rows: [
      ['Distance', formatDistance(leg.metres, unit)],
      ['Drive', formatDuration(leg.seconds)],
      ...(visit ? ([['Arrive', formatClock(visit.arrive / 60)]] as const) : []),
    ],
  };
}
