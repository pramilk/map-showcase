// A planned run in forms that leave this site: Google Maps links and a plain text list.
import type { LatLon } from '../../../shared/geo/LatLon';
import { formatPoint } from '../../../shared/url/formatPoint';
import { formatClock } from './clockTime';
import type { DeliveryDraft } from './DeliveryDraft';
import type { DeliveryPlan } from './DeliveryPlan';
import { stopName } from './stopText';

/** Google's documented limits on stops between the first and last of one link. */
export const WAYPOINTS_DESKTOP = 9;
export const WAYPOINTS_PHONE = 3;

export interface MapsPart {
  url: string;
  /** The first and last visit numbers it drives to; 0 is the start. */
  from: number;
  to: number;
}

/** The places in the order driven: the start, each visit, and the start again when returning. */
export function drivenPoints(draft: DeliveryDraft, plan: DeliveryPlan): LatLon[] {
  const { start, stops, settings } = draft;
  if (!start || plan.visits.length === 0) return [];
  const visited = plan.visits.flatMap(({ stop }) => stops[stop]?.point ?? []);
  return [start, ...visited, ...(settings.returnToStart ? [start] : [])];
}

/** Directions links that drive the places in order, split so each stays within Google's limit. */
export function googleMapsParts(points: readonly LatLon[], waypoints: number): MapsPart[] {
  const parts: MapsPart[] = [];
  const legs = waypoints + 1;
  for (let first = 0; first < points.length - 1; first += legs) {
    const slice = points.slice(first, first + legs + 1);
    const [origin, destination] = [slice[0] as LatLon, slice.at(-1) as LatLon];
    const query = new URLSearchParams({
      api: '1',
      travelmode: 'driving',
      origin: formatPoint(origin),
      destination: formatPoint(destination),
    });
    const between = slice.slice(1, -1).map(formatPoint);
    if (between.length > 0) query.set('waypoints', between.join('|'));
    parts.push({ url: `https://www.google.com/maps/dir/?${query}`, from: first, to: first + slice.length - 1 });
  }
  return parts;
}

/** The run as text to paste into a message: time, name and position of each place, in order. */
export function stopListText(draft: DeliveryDraft, plan: DeliveryPlan): string {
  const { start, stops, settings } = draft;
  const from = draft.startName ? `Start: ${draft.startName}` : 'Start';
  const lines = start ? [`${formatClock(settings.departAt)}  ${from}  (${formatPoint(start)})`] : [];
  plan.visits.forEach(({ stop, arrive }, i) => {
    const place = stops[stop];
    if (!place) return;
    const flag = place.priority ? ' [priority]' : '';
    lines.push(`${formatClock(arrive / 60)}  ${i + 1}. ${stopName(place)}${flag}  (${formatPoint(place.point)})`);
  });
  lines.push(`${formatClock(plan.totals.finish / 60)}  ${settings.returnToStart ? 'Back at the start' : 'Done'}`);
  return lines.join('\n');
}
