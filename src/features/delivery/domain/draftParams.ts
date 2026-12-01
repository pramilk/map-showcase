// The run in the page address. Stop names are left out on purpose: they may be addresses of real people.
//   from=lat,lon&stops=lat,lon;lat,lon,p,first,a:2,w:540-720,t:10&dep=540&svc=5&ret=0&end=1020
import { parseLatLon } from '../../../shared/geo/parseLatLon';
import { formatPoint } from '../../../shared/url/formatPoint';
import { DeliveryDraft } from './DeliveryDraft';
import { DEFAULT_SETTINGS, type DeliverySettings } from './DeliverySettings';
import type { Stop } from './Stop';

const DAY_MINUTES = 24 * 60;
const MAX_SERVICE_MINUTES = 8 * 60;

const whole = (text: string | null | undefined, min: number, max: number): number | undefined => {
  const value = text ? Number(text) : Number.NaN;
  return Number.isInteger(value) && value >= min && value <= max ? value : undefined;
};

function encodeStop({ point, priority, place, after, from, to, serviceMinutes }: Stop): string {
  const parts = [formatPoint(point)];
  if (priority) parts.push('p');
  // Positions and stop numbers are written counting from 1, as shown on the page.
  if (place !== undefined) parts.push(typeof place === 'number' ? `n:${place}` : place);
  if (after !== undefined) parts.push(`a:${after + 1}`);
  if (from !== undefined || to !== undefined) parts.push(`w:${from ?? ''}-${to ?? ''}`);
  if (serviceMinutes !== undefined) parts.push(`t:${serviceMinutes}`);
  return parts.join(',');
}

function decodeStop(text: string, index: number): Stop | null {
  const [lat, lon, ...rules] = text.split(',');
  const point = parseLatLon(`${lat},${lon}`);
  if (!point) return null;
  const stop: Stop = { point };
  for (const rule of rules) {
    const [key, value] = rule.split(':');
    if (key === 'p') stop.priority = true;
    else if (key === 'first' || key === 'last') stop.place = key;
    else if (key === 'n') stop.place = whole(value, 1, DeliveryDraft.MAX_STOPS);
    else if (key === 'a') {
      const earlier = whole(value, 1, DeliveryDraft.MAX_STOPS);
      if (earlier !== undefined && earlier !== index + 1) stop.after = earlier - 1;
    } else if (key === 'w') {
      const [from, to] = (value ?? '').split('-');
      stop.from = whole(from, 0, DAY_MINUTES - 1);
      stop.to = whole(to, 0, DAY_MINUTES - 1);
    } else if (key === 't') stop.serviceMinutes = whole(value, 0, MAX_SERVICE_MINUTES);
  }
  return stop;
}

/** Reads the run from the address. Anything missing or invalid is left out or takes its default. */
export function decodeDraft(params: URLSearchParams): DeliveryDraft {
  const stops = (params.get('stops') ?? '').split(';').flatMap((text, index) => decodeStop(text, index) ?? []);
  const settings: DeliverySettings = {
    departAt: whole(params.get('dep'), 0, DAY_MINUTES - 1) ?? DEFAULT_SETTINGS.departAt,
    serviceMinutes: whole(params.get('svc'), 0, MAX_SERVICE_MINUTES) ?? DEFAULT_SETTINGS.serviceMinutes,
    returnToStart: params.get('ret') !== '0',
    shiftEndsAt: whole(params.get('end'), 0, DAY_MINUTES - 1),
    ...(params.get('own') === '1' && { keepOrder: true }),
  };
  return new DeliveryDraft(
    parseLatLon(params.get('from') ?? ''),
    stops.map((stop) =>
      stop.after !== undefined && stop.after >= stops.length ? { ...stop, after: undefined } : stop,
    ),
    settings,
  );
}

/** The fragment parts for the run; defaults are left out. */
export function encodeDraft({ start, stops, settings }: DeliveryDraft): string[] {
  const parts: string[] = [];
  if (start) parts.push(`from=${formatPoint(start)}`);
  if (stops.length > 0) parts.push(`stops=${stops.map(encodeStop).join(';')}`);
  const { departAt, serviceMinutes, returnToStart, shiftEndsAt, keepOrder } = settings;
  if (departAt !== DEFAULT_SETTINGS.departAt) parts.push(`dep=${departAt}`);
  if (serviceMinutes !== DEFAULT_SETTINGS.serviceMinutes) parts.push(`svc=${serviceMinutes}`);
  if (!returnToStart) parts.push('ret=0');
  if (shiftEndsAt !== undefined) parts.push(`end=${shiftEndsAt}`);
  if (keepOrder) parts.push('own=1');
  return parts;
}
