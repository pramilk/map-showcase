import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapProgress } from '../../../shared/components/MapProgress';
import type { SheetSnap } from '../../../shared/components/SheetWorkspace';
import { SliderField } from '../../../shared/components/SliderField';
import { Workspace } from '../../../shared/components/Workspace';
import type { LatLon } from '../../../shared/geo/LatLon';
import { useAddressNames } from '../../../shared/geocode/useAddressNames';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import type { PopupContent } from '../../../shared/map/PopupContent';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { DISTANCE_UNITS, formatSpeed } from '../../../shared/path/distanceUnits';
import { USUAL_WALK_KMH, useTravelSpeeds } from '../../../shared/settings/speedPreference';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { formatPoint } from '../../../shared/url/formatPoint';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { formatClock, formatDate } from '../domain/formatTime';
import type { Journey, RideLeg, Stop } from '../domain/journeys';
import { journeyText } from '../domain/journeyText';
import { directionFrom } from '../domain/routeTimetable';
import type { DayKind } from '../domain/transitDay';
import { TRANSIT_REGIONS, type TransitRegion } from '../domain/transitRegions';
import {
  clockOf,
  DAY_KINDS,
  dayKindNow,
  decodeTransitView,
  EMPTY_TRANSIT,
  encodeTransitView,
  LIMITS,
  minutesOf,
  type TransitMode,
  type TransitViewState,
  type TransitWhen,
  TYPICAL_WINDOW,
  WALK_RANGE,
} from '../domain/transitViewState';
import { MAX_END_WALK_SECONDS } from '../domain/walking';
import { useTransitSearch } from '../hooks/useTransitSearch';
import { secondsNow } from '../services/liveFeeds';
import { browserTransitSearch, type TransitSearch } from '../services/TransitClient';
import type {
  LinesAnswer,
  PlanAnswer,
  ReachAnswer,
  StopAnswer,
  StopsAnswer,
  TimetableAnswer,
  TimetableInfo,
  TransitJob,
  VehiclesAnswer,
} from '../services/transitMessages';
import { FaresCard } from './FaresCard';
import { inkOn, JourneyList } from './JourneyList';
import { LiveNote, type LiveStatus } from './LiveNote';
import { printJourney } from './printJourney';
import { ReachLegend } from './ReachLegend';
import { RouteTimetableCard } from './RouteTimetableCard';
import { Segmented } from './Segmented';
import { ShareTransit } from './ShareTransit';
import { SwitchRow } from './SwitchRow';
import { VEHICLE_NAMES } from './TransitIcons';
import { TransitPeek } from './TransitPeek';
import { TripEnds } from './TripEnds';
import {
  hexOverlay,
  linesOverlay,
  pinOverlay,
  RIDE_FALLBACK,
  routeOverlay,
  STOPS_MIN_ZOOM,
  stopsOverlay,
  TRANSIT_HEX_LAYER_ID,
  TRANSIT_LINE_LAYER_ID,
  TRANSIT_PIN_LAYER_ID,
  TRANSIT_STOPS_LAYER_ID,
  TRANSIT_VEHICLE_LAYER_ID,
  tripOverlay,
  vehiclesOverlay,
} from './transitOverlay';

const REGION = TRANSIT_REGIONS[0] as TransitRegion;
/** Public places to try it from: Pike Place Market, and the University of Washington. */
const EXAMPLE_FROM: LatLon = { lat: 47.6097, lon: -122.3422 };
const EXAMPLE_TO: LatLon = { lat: 47.6553, lon: -122.3035 };
const OPTIONS = 4;
/** The map opens on the region the timetable covers, not near the visitor: elsewhere there is nothing to show. */
const REGION_VIEW = { lon: REGION.centre[0], lat: REGION.centre[1], zoom: 10.5, bearing: 0, pitch: 0 };

/** How often live vehicles are asked for: the agencies refresh about this often, and the site keeps each for 15 s. */
const LIVE_REFRESH_MS = 20_000;
/** A stop's live departures are asked for again when pointed at after this long. */
const LIVE_STOP_KEEP_MS = 15_000;

/** The longest of the walks offered. */
/** How far the walks from every stop were worked out when the timetables were built. */
const BUILT_WALK_MINUTES = MAX_END_WALK_SECONDS / 60;
/**
 * The order of the panel's parts on a phone, where the results come before the settings that change them and the
 * introduction comes last, as the sheet is short. Wider screens keep the order they are written in.
 */
const SECONDS_PER_DAY = 86_400;

const PHONE = {
  mode: 'max-md:order-1',
  ends: 'max-md:order-2',
  when: 'max-md:order-3',
  hint: 'max-md:order-4',
  results: 'max-md:order-5',
  problem: 'max-md:order-6',
  walk: 'max-md:order-7',
  limit: 'max-md:order-8',
  departure: 'max-md:order-9',
  layers: 'max-md:order-10',
  fares: 'max-md:order-11',
  footer: 'max-md:order-12',
  share: 'max-md:order-0',
  intro: 'max-md:order-14 max-md:border-t max-md:border-line max-md:pt-4',
} as const;

/** While leaving now, the time is looked at again this often. */
const NOW_REFRESH_MS = 60_000;
/** How long the pointer rests on a hexagon before the trip there is planned and drawn. */
const PREVIEW_DELAY_MS = 150;

/** The middle of a hexagon on the map. */
function hexCentre(hex: { geometry: { coordinates: number[][][] } }): LatLon {
  const corners = hex.geometry.coordinates[0]?.slice(0, 6) ?? [];
  let lon = 0;
  let lat = 0;
  for (const [x = 0, y = 0] of corners) {
    lon += x;
    lat += y;
  }
  const count = Math.max(1, corners.length);
  return { lon: lon / count, lat: lat / count };
}

const DAY_LABELS: Record<DayKind, string> = { weekday: 'Weekday', saturday: 'Saturday', sunday: 'Sunday' };

/** A time as it is said at a stop: "Now", "4 min", or a clock time when it is an hour or more away. */
export function minutesFrom(time: number, now: number): string {
  const minutes = Math.round((time - now) / 60);
  if (minutes <= 0) return 'Now';
  return minutes < 60 ? `${minutes} min` : formatClock(time);
}

/** How long ago a vehicle was heard from. */
export function secondsAgo(seconds: number): string {
  if (seconds < 10) return 'just now';
  return seconds < 60 ? `${Math.round(seconds)} s ago` : `${Math.round(seconds / 60)} min ago`;
}

/** How late a departure is, in a word: within a minute is on time. */
export function lateness(seconds: number): { text: string; tone: 'good' | 'warning' } {
  const minutes = Math.round(Math.abs(seconds) / 60);
  if (minutes < 1) return { text: 'on time', tone: 'good' };
  return { text: `${minutes} min ${seconds > 0 ? 'late' : 'early'}`, tone: 'warning' };
}

/** The routes of these line features, each once, in the order given. */
function routesAt(lines: LinesAnswer['lines'] | undefined, indexes: readonly number[]) {
  const seen = new Set<number>();
  return indexes.flatMap((index) => {
    const line = lines?.features[index]?.properties;
    if (!line || seen.has(line.routeIndex)) return [];
    seen.add(line.routeIndex);
    return [line];
  });
}

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
  search?: TransitSearch;
}

export function TransitWorkspace({ children, search = browserTransitSearch }: Props) {
  const { state, setState, ready } = useFragmentState<TransitViewState>(
    EMPTY_TRANSIT,
    decodeTransitView,
    encodeTransitView,
  );
  const {
    mode,
    from,
    to,
    when,
    day: chosenDay,
    at: chosenAt,
    limit,
    walk: maxWalk,
    exact,
    lines: showLines,
    live,
    basemap,
    camera,
  } = state;
  // Leaving now: the time and kind of day it is in the region, checked every minute; not known before the page runs.
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    if (when !== 'now') return;
    const tick = () => setNowMs(Date.now());
    tick();
    const timer = setInterval(tick, NOW_REFRESH_MS);
    return () => clearInterval(timer);
  }, [when]);
  const timeKnown = when !== 'now' || nowMs !== null;
  const day = when === 'now' && nowMs !== null ? dayKindNow(REGION.timeZone, nowMs) : chosenDay;
  const at = when === 'now' && nowMs !== null ? Math.floor(secondsNow(REGION.timeZone, nowMs) / 60) : chosenAt;
  const arrive = when === 'arrive';
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  // On a phone the tool is a sheet over the map: how far it is open, and how much of the map it covers.
  const [snap, setSnap] = useState<SheetSnap>('half');
  const [covered, setCovered] = useState(0);
  useEffect(() => surface?.setBottomInset(covered), [surface, covered]);
  const update = useCallback(
    (change: Partial<TransitViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );

  // Walks at the pace chosen under Settings; at the usual one nothing is said, so the jobs stay as they were.
  const { walkKmh } = useTravelSpeeds();
  // The pace is said only when it is not the usual one, and arriving only when asked for.
  const walking = {
    ...(walkKmh === USUAL_WALK_KMH ? {} : { walkKmh }),
    ...(arrive && { arrive: true }),
    maxWalkMinutes: maxWalk,
  };
  const reachJob: TransitJob | null =
    mode === 'reach' && from && timeKnown
      ? {
          type: 'reach',
          region: REGION.id,
          kind: day,
          origin: from,
          time: at * 60,
          windowMinutes: exact ? 0 : TYPICAL_WINDOW,
          maxMinutes: limit,
          ...walking,
        }
      : null;
  const planJob: TransitJob | null =
    mode === 'trip' && from && to && timeKnown
      ? {
          type: 'plan',
          region: REGION.id,
          kind: day,
          from,
          to,
          time: at * 60,
          count: OPTIONS,
          ...(when === 'now' && { live: true }),
          ...walking,
        }
      : null;
  const linesJob: TransitJob | null = showLines ? { type: 'lines', region: REGION.id, kind: day } : null;
  const reach = useTransitSearch<ReachAnswer>(reachJob, search);
  const lines = useTransitSearch<LinesAnswer>(linesJob, search);
  const plan = useTransitSearch<PlanAnswer>(planJob, search);

  // A clicked line or stop: the routes that run there, and the one whose timetable is open. A direction of -1 is the
  // one that leaves the stop clicked.
  const [lineChoice, setLineChoice] = useState<{
    routes: { index: number; name: string; color: string }[];
    route: number;
    direction: number;
    stop?: Stop;
  } | null>(null);
  // Stops tell live times when asked to, and always while a route is shown, whose vehicles are shown live too.
  const liveStops = live || lineChoice !== null;
  const timetableJob: TransitJob | null = lineChoice
    ? { type: 'timetable', region: REGION.id, kind: day, route: lineChoice.route }
    : null;
  const timetable = useTransitSearch<TimetableAnswer>(timetableJob, search);
  const today = dayKindNow(REGION.timeZone);
  // Every stop, once the visitor has begun or comes close enough to see them, a zoom before they are drawn, so they
  // are there on arrival; not downloaded for a page only glanced at. The basemap's own stop icons give way to these.
  const nearStops = (camera?.zoom ?? 0) >= STOPS_MIN_ZOOM - 1;
  const stopsJob: TransitJob | null =
    ready && (from || showLines || live || nearStops) ? { type: 'stops', region: REGION.id, kind: day } : null;
  const stops = useTransitSearch<StopsAnswer>(stopsJob, search);
  const current = mode === 'reach' ? reach : plan;
  const info: TimetableInfo | null = reach.answer?.info ?? plan.answer?.info ?? lines.answer?.info ?? null;

  const journeys = plan.answer?.journeys ?? [];
  // The next answer is brought into view: for an example, a place typed in, or a shared link with no view of its own.
  // A click or a drag leaves the map where the visitor put it.
  const frameNext = useRef(false);

  // What the A and B boxes say: the name chosen in the box, or else the address found at a pin on the map.
  const [typed, setTyped] = useState<ReadonlyMap<string, string>>(new Map());
  const addresses = useAddressNames(
    ready && mode === 'trip' ? [from, to].filter((point): point is LatLon => point !== null) : [],
  );
  const nameOf = (point: LatLon | null) =>
    point ? (typed.get(formatPoint(point)) ?? addresses.get(formatPoint(point)) ?? null) : null;
  const choose = (end: 'from' | 'to', { name, lat, lon }: LatLon & { name: string }) => {
    const point = { lat, lon };
    setTyped((now) => new Map(now).set(formatPoint(point), name));
    frameNext.current = true;
    update(end === 'from' ? { from: point } : { to: point });
  };
  // A new set of options opens on the first.
  const [choice, setChoice] = useState<{ answer: PlanAnswer | null; index: number }>({ answer: null, index: 0 });
  const chosen = choice.answer === plan.answer ? choice.index : 0;
  const setChosen = (index: number) => setChoice({ answer: plan.answer, index });
  /** The way chosen in a trip, which is what is shared and printed. */
  const picked = mode === 'trip' ? journeys[chosen] : undefined;

  // Clicking puts the start, then in a trip the end; a further click moves the end.
  const place = useCallback(
    (point: LatLon) =>
      setState((now) => (now.mode === 'trip' && now.from ? { ...now, to: point } : { ...now, from: point })),
    [setState],
  );
  useMapInteraction(surface, {
    camera,
    points: [from, mode === 'trip' ? to : null].filter((point): point is LatLon => point !== null),
    dragLayerId: TRANSIT_PIN_LAYER_ID,
    onCamera: useCallback((next) => update({ camera: next }), [update]),
    onClick: useCallback(
      (point: LatLon) => {
        place(point);
        // The map is what was touched: the sheet gets out of its way.
        setSnap('peek');
      },
      [place],
    ),
    onDrag: useCallback((index, point) => update(index === 0 ? { from: point } : { to: point }), [update]),
  });

  // Hexagons first, then the lines, the journey and the pins on top: the order their layers are made in.
  const hexLayer = useMemo(
    () => hexOverlay(mode === 'reach' ? (reach.answer?.hexes ?? null) : null, limit),
    [mode, reach.answer, limit],
  );
  const lineLayer = useMemo(
    () => linesOverlay(showLines ? (lines.answer?.lines ?? null) : null),
    [showLines, lines.answer],
  );
  const stopLayer = useMemo(() => stopsOverlay(stops.answer?.stops ?? null), [stops.answer]);
  // The route whose timetable is open, the way it goes in the direction shown.
  const openTimetable = lineChoice && timetable.answer && !timetable.loading ? timetable.answer.timetable : null;
  const directionShown =
    lineChoice && openTimetable
      ? lineChoice.direction < 0
        ? lineChoice.stop
          ? directionFrom(openTimetable, lineChoice.stop)
          : 0
        : Math.min(lineChoice.direction, openTimetable.directions.length - 1)
      : 0;
  const openDirection = openTimetable?.directions[directionShown] ?? null;
  // The stop pointed at in the open timetable, marked on the map.
  const [focusStop, setFocusStop] = useState<Stop | null>(null);
  const routeLayer = useMemo(
    () => routeOverlay(openDirection, openTimetable?.route.color || RIDE_FALLBACK, focusStop, lineChoice?.stop ?? null),
    [openDirection, openTimetable, focusStop, lineChoice?.stop],
  );
  // Brought into view when it opens or turns round; opened from a stop, the map stays on the stop.
  const fromStop = Boolean(lineChoice?.stop);
  useEffect(() => {
    if (surface && openDirection && !fromStop) {
      surface.showAll(openDirection.path.map(([lon = 0, lat = 0]) => ({ lat, lon })));
    }
  }, [surface, openDirection, fromStop]);
  // The vehicles worth showing: those of the route whose timetable is open, going the way shown, and those of the rides
  // of the chosen trip, going its way. Not every vehicle of the region: that is only clutter.
  const shownJourney = mode === 'trip' ? (journeys[chosen] ?? null) : null;
  const want = [
    ...(lineChoice && openDirection ? [{ route: lineChoice.route, headsign: openDirection.headsign }] : []),
    ...(shownJourney?.legs ?? []).flatMap((leg) =>
      leg.kind === 'ride' ? [{ route: leg.routeIndex, headsign: leg.headsign }] : [],
    ),
  ];
  const wantKey = want.map(({ route, headsign }) => `${route}/${headsign}`).join('|');
  // They are asked for again every few seconds while the page is in view; not at all while it is hidden, and at once
  // on coming back to it.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!wantKey) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const run = () => {
      clearInterval(timer);
      timer = undefined;
      if (document.visibilityState !== 'visible') return;
      timer = setInterval(() => setTick((now) => now + 1), LIVE_REFRESH_MS);
    };
    const changed = () => {
      if (document.visibilityState === 'visible') setTick((now) => now + 1);
      run();
    };
    run();
    document.addEventListener('visibilitychange', changed);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', changed);
    };
  }, [wantKey]);
  const vehiclesJob: TransitJob | null =
    ready && want.length > 0 ? { type: 'vehicles', region: REGION.id, kind: today, want, tick } : null;
  const vehicles = useTransitSearch<VehiclesAnswer>(vehiclesJob, search);
  // Only those still wanted: the last answer stays until the next, which may be for routes no longer shown.
  const shownVehicles = useMemo(() => {
    const wanted = new Set(wantKey.split('|'));
    const all = vehicles.answer?.vehicles;
    if (!all || !wantKey) return null;
    return {
      ...all,
      features: all.features.filter(({ properties }) => wanted.has(`${properties.route}/${properties.headsign}`)),
    };
  }, [wantKey, vehicles.answer]);
  const vehicleLayer = useMemo(() => vehiclesOverlay(shownVehicles), [shownVehicles]);
  // What the live data says of them, beside the timetable and beside the trip.
  const liveStatus = (wanted: readonly { route: number; headsign: string }[]): LiveStatus | null => {
    if (!shownVehicles || wanted.length === 0) return null;
    if (!vehicles.answer?.reached) return { running: null, vehicle: 'bus' };
    const keys = new Set(wanted.map(({ route, headsign }) => `${route}/${headsign}`));
    const these = shownVehicles.features.filter(({ properties }) =>
      keys.has(`${properties.route}/${properties.headsign}`),
    );
    return { running: these.length, vehicle: these[0]?.properties.vehicle ?? 'bus' };
  };
  // Live vehicles are drawn for an open route or a chosen trip whatever the switch says, and the switch says so.
  const liveShown = liveStops || want.length > 0;
  const forced = !live && (lineChoice !== null || want.length > 0);
  const cardLive = liveStatus(want.slice(0, lineChoice && openDirection ? 1 : 0));
  const tripLive = liveStatus(want.slice(lineChoice && openDirection ? 1 : 0));
  // The trip to a hexagon pointed at, for as long as the map it was pointed at is shown.
  const [preview, setPreview] = useState<{
    answer: ReachAnswer;
    journey: Journey;
    from: LatLon;
    to: LatLon;
  } | null>(null);
  const shownPreview = mode === 'reach' && preview?.answer === reach.answer ? preview : null;
  const journeyLayer = useMemo(
    () =>
      mode === 'trip'
        ? tripOverlay(from, to, journeys[chosen] ?? null)
        : tripOverlay(shownPreview?.from ?? null, shownPreview?.to ?? null, shownPreview?.journey ?? null),
    [mode, from, to, journeys, chosen, shownPreview],
  );
  const pinLayer = useMemo(
    () =>
      pinOverlay(
        mode === 'reach'
          ? from
            ? [{ point: from, label: 'S' }]
            : []
          : [
              ...(from ? [{ point: from, label: 'A' as const }] : []),
              ...(to ? [{ point: to, label: 'B' as const }] : []),
            ],
      ),
    [mode, from, to],
  );
  useEffect(() => {
    if (!surface) return;
    surface.setOverlay(hexLayer);
    surface.setOverlay(lineLayer);
    surface.setOverlay(stopLayer);
    surface.setOverlay(routeLayer);
    surface.setOverlay(journeyLayer);
    surface.setOverlay(vehicleLayer);
    surface.setOverlay(pinLayer);
  }, [surface, hexLayer, lineLayer, stopLayer, routeLayer, journeyLayer, vehicleLayer, pinLayer]);

  // Pointing at a line names it; pointing at a hexagon tells its times.
  const hexes = useRef(reach.answer?.hexes);
  hexes.current = reach.answer?.hexes;
  const reachAnswer = useRef(reach.answer);
  reachAnswer.current = reach.answer;
  const pinRef = useRef(from);
  pinRef.current = from;
  const walkingRef = useRef(walking);
  walkingRef.current = walking;
  const hexRoutes = useRef(reach.answer?.routes);
  hexRoutes.current = reach.answer?.routes;
  const lineFeatures = useRef(lines.answer?.lines);
  lineFeatures.current = lines.answer?.lines;
  const stopNames = useRef(stops.answer?.stops);
  stopNames.current = stops.answer?.stops;
  const vehicleFeatures = useRef(vehicles.answer?.vehicles);
  vehicleFeatures.current = vehicles.answer?.vehicles;
  useEffect(() => {
    if (!surface) return;
    let onLine = false;
    let onStop = -1;
    let onVehicle = false;
    // A vehicle: its route, where it is going, and how long ago it was last heard from.
    const stopVehicles = surface.onPointerOver(TRANSIT_VEHICLE_LAYER_ID, (point, index) => {
      const vehicle = index === undefined ? undefined : vehicleFeatures.current?.features[index]?.properties;
      onVehicle = Boolean(point && vehicle);
      if (!point || !vehicle) {
        surface.setPopup(null);
        return;
      }
      const kind = VEHICLE_NAMES[vehicle.vehicle];
      surface.setPopup({
        point,
        title: kind,
        live: true,
        list: [
          {
            chip: { label: vehicle.name || '?', color: vehicle.color, ink: vehicle.ink || inkOn(vehicle.color) },
            text: vehicle.headsign
              ? `to ${vehicle.headsign}`
              : vehicle.name
                ? `Route ${vehicle.name}`
                : 'Not in service',
            detail: `${vehicle.label ? `No. ${vehicle.label} · ` : ''}seen ${secondsAgo(vehicle.age)}`,
          },
        ],
        rows: [],
      });
    });
    // What leaves a stop, asked for when it is pointed at, kept for when it is pointed at again: live, only briefly.
    const known = new Map<number, { answer: StopAnswer; at: number }>();
    const kept = (index: number) => {
      const found = known.get(index);
      return found && (!liveStops || Date.now() - found.at < LIVE_STOP_KEEP_MS) ? found.answer : undefined;
    };
    const stopJob = (index: number): TransitJob =>
      liveStops
        ? { type: 'stop', region: REGION.id, kind: today, stop: index, from: 0, live: true }
        : { type: 'stop', region: REGION.id, kind: day, stop: index, from: at * 60 };
    const ask = (index: number) =>
      search
        .run(stopJob(index), new AbortController().signal, () => {})
        .then((found) => {
          if (found.type !== 'stop') throw new Error('Not a stop');
          known.set(index, { answer: found, at: Date.now() });
          return found;
        });
    const describeStop = (point: LatLon, answer: StopAnswer) => {
      const { name, lines: leaving } = answer.departures;
      const now = answer.live?.from;
      surface.setPopup({
        point,
        title: name,
        live: now !== undefined,
        // Each line and direction leaving here: its badge, where it goes, and its next departures.
        list: leaving.slice(0, 8).map(({ route, headsign, times, late }) => {
          const info = answer.routes[route];
          const color = info?.color || RIDE_FALLBACK;
          const first = late?.[0];
          return {
            chip: { label: info?.name ?? '', color, ink: info?.textColor || inkOn(color) },
            text: headsign ? `to ${headsign}` : (info?.name ?? ''),
            // Each time kept whole on one line, the list breaking between them; live, as minutes from now.
            detail: times
              .map((time) => (now === undefined ? formatClock(time) : minutesFrom(time, now)).replace(' ', ' '))
              .join(' · '),
            ...(first !== undefined && first !== null && { live: true, status: lateness(first) }),
          };
        }),
        rows: [],
        note:
          leaving.length === 0
            ? now === undefined
              ? `Nothing more leaves here after ${formatClock(at * 60)}.`
              : 'Nothing more leaves here today.'
            : `${leaving.length > 8 ? `And ${leaving.length - 8} more. ` : ''}${
                answer.live && !answer.live.reached ? 'Live times could not be had; these are timetabled. ' : ''
              }Click for the timetables.`,
      });
    };
    const stopStops = surface.onPointerOver(TRANSIT_STOPS_LAYER_ID, (point, index) => {
      if (onVehicle) return;
      onStop = point && index !== undefined ? index : -1;
      if (!point || index === undefined) {
        surface.setPopup(null);
        return;
      }
      const answer = kept(index);
      if (answer) {
        describeStop(point, answer);
        return;
      }
      surface.setPopup({
        point,
        title: stopNames.current?.features[index]?.properties.name ?? 'Stop',
        rows: [],
        note: liveStops ? 'Finding when each is due…' : 'Finding what leaves here…',
      });
      ask(index)
        .then((found) => {
          if (onStop === index) describeStop(point, found);
        })
        .catch(() => {});
    });
    // Every route that runs where the pointer is, as several often share a street.
    const stopLines = surface.onPointerOver(TRANSIT_LINE_LAYER_ID, (point, _index, all = []) => {
      if (onStop >= 0 || onVehicle) return;
      const here = routesAt(lineFeatures.current, all);
      onLine = Boolean(point && here.length > 0);
      if (!point || here.length === 0) {
        surface.setPopup(null);
        return;
      }
      surface.setPopup({
        point,
        title: here.length === 1 ? VEHICLE_NAMES[here[0]?.vehicle ?? 'bus'] : `${here.length} lines here`,
        // Each line as its badge; the one line's run, when there is only one.
        chips: here.slice(0, 12).map(({ route, color }) => ({ label: route, color, ink: inkOn(color) })),
        rows: [],
        note:
          here.length === 1
            ? `${here[0]?.description ? `${here[0].description}. ` : ''}Click for its timetable.`
            : `${here.length > 12 ? `And ${here.length - 12} more. ` : ''}Click for their timetables.`,
      });
    });
    // A click on a vehicle opens its route's timetable, and a click on a stop the timetables of the routes leaving it,
    // at that stop. Each is handled before a click on what is under it, which it then stands in for.
    let stopClicked = false;
    const handled = () => {
      stopClicked = true;
      setTimeout(() => {
        stopClicked = false;
      });
    };
    const vehicleOpen = surface.onFeatureClick([TRANSIT_VEHICLE_LAYER_ID], (index) => {
      const vehicle = vehicleFeatures.current?.features[index]?.properties;
      if (!vehicle || vehicle.route < 0) return;
      handled();
      setLineChoice({
        routes: [{ index: vehicle.route, name: vehicle.name, color: vehicle.color }],
        route: vehicle.route,
        direction: 0,
      });
    });
    const openStop = (index: number, answer: StopAnswer) => {
      const feature = stopNames.current?.features[index];
      const [lon = 0, lat = 0] = feature?.geometry.coordinates ?? [];
      const seen = new Set<number>();
      const routes = answer.departures.lines.flatMap(({ route }) => {
        const info = answer.routes[route];
        if (seen.has(route) || !info) return [];
        seen.add(route);
        return [{ index: route, name: info.name, color: info.color || RIDE_FALLBACK }];
      });
      const [first] = routes;
      if (!first) return;
      setLineChoice({
        routes,
        route: first.index,
        direction: -1,
        stop: { name: feature?.properties.name ?? answer.departures.name, lat, lon },
      });
    };
    const stopOpen = surface.onFeatureClick([TRANSIT_STOPS_LAYER_ID], (index) => {
      if (stopClicked) return;
      handled();
      const answer = kept(index);
      if (answer) {
        openStop(index, answer);
        return;
      }
      ask(index)
        .then((found) => openStop(index, found))
        .catch(() => {});
    });
    const stopClick = surface.onFeatureClick([TRANSIT_LINE_LAYER_ID], (_index, all) => {
      if (stopClicked) return;
      const here = routesAt(lineFeatures.current, all);
      const [first] = here;
      if (!first) return;
      handled();
      setLineChoice({
        routes: here.map(({ routeIndex, route, color }) => ({ index: routeIndex, name: route, color })),
        route: first.routeIndex,
        direction: 0,
      });
    });
    // The trip to the hexagon pointed at, drawn on the map once the pointer rests: planned at the time its typical
    // sample left, or arrived by, so it is the trip the colour stands for.
    let previewOf = -1;
    let previewTimer: ReturnType<typeof setTimeout> | undefined;
    let previewAsk: AbortController | null = null;
    /** The hexagon's popup, told again with the trip drawn once it is found. */
    let hexPopup: (PopupContent & { point: LatLon }) | null = null;
    let drawn: { index: number; chips: NonNullable<PopupContent['chips']>; note: string } | null = null;
    const showPreview = (index: number | undefined) => {
      if ((index ?? -1) === previewOf) return;
      previewOf = index ?? -1;
      drawn = null;
      clearTimeout(previewTimer);
      previewAsk?.abort();
      setPreview(null);
      const answer = reachAnswer.current;
      const hex = index === undefined ? undefined : answer?.hexes.features[index];
      const pin = pinRef.current;
      if (!answer || !hex || !pin || !hex.properties.via) return;
      previewTimer = setTimeout(() => {
        const centre = hexCentre(hex);
        const ends = arrive ? { from: centre, to: pin } : { from: pin, to: centre };
        const ask = new AbortController();
        previewAsk = ask;
        search
          .run(
            {
              type: 'plan',
              region: REGION.id,
              kind: day,
              ...ends,
              time: hex.properties.t,
              count: 1,
              ...walkingRef.current,
            },
            ask.signal,
            () => {},
          )
          .then((found) => {
            const journey = found.type === 'plan' ? found.journeys[0] : undefined;
            if (ask.signal.aborted || !journey) return;
            setPreview({ answer, journey, ...ends });
            // The badges of the trip drawn, which may differ from the typical one where two ways take about as long.
            const rides = journey.legs.filter((leg): leg is RideLeg => leg.kind === 'ride');
            if (rides.length === 0 || index === undefined) return;
            drawn = {
              index,
              chips: rides.map((ride) => {
                const color = ride.color || RIDE_FALLBACK;
                return { label: ride.route, color, ink: ride.textColor || inkOn(color) };
              }),
              note: `Shown: leave ${formatClock(journey.depart)}, arrive ${formatClock(journey.arrive)}. Click for this trip, step by step.`,
            };
            if (hexPopup) surface.setPopup({ ...hexPopup, chips: drawn.chips, note: drawn.note });
          })
          .catch(() => {});
      }, PREVIEW_DELAY_MS);
    };
    const stop = surface.onPointerOver(TRANSIT_HEX_LAYER_ID, (point, index) => {
      if (onLine || onStop >= 0 || onVehicle) return;
      const hex = index === undefined ? undefined : hexes.current?.features[index];
      if (!point || !hex) {
        hexPopup = null;
        showPreview(undefined);
        surface.setPopup(null);
        return;
      }
      showPreview(index);
      const { m, lo, hi, via } = hex.properties;
      // The lines taken, as their own coloured badges, in order; or a walk.
      const routes = hexRoutes.current ?? {};
      const chips = via
        ? via.split('>').flatMap((part) => {
            const route = routes[Number(part)];
            if (!route) return [];
            const color = route.color || RIDE_FALLBACK;
            return [{ label: route.name, color, ink: route.textColor || inkOn(color) }];
          })
        : [{ label: 'Walk', color: 'var(--tint)', ink: 'var(--text)' }];
      const spread =
        exact || lo === hi
          ? ''
          : hi < 0
            ? arrive
              ? `From ${lo} min; for some arrival times there is no way within ${limit} min. `
              : `From ${lo} min; some departures do not get there within ${limit} min. `
            : `${lo} to ${hi} min, depending on when you ${arrive ? 'need to be there' : 'leave'}. `;
      hexPopup = {
        point,
        title: exact ? `${arrive ? 'Arriving by' : 'Leaving at'} ${formatClock(at * 60)}` : 'Typical trip',
        lead: { value: `${Math.round(m)} min`, caption: via ? 'by transit and on foot' : 'on foot' },
        chips,
        rows: [],
        note: `${spread}Click for this trip, step by step.`,
      };
      const found = drawn?.index === index ? drawn : null;
      surface.setPopup(found ? { ...hexPopup, chips: found.chips, note: found.note } : hexPopup);
    });
    // A click on a hexagon plans the trip there, or from there, as a trip from A to B.
    const hexOpen = surface.onFeatureClick([TRANSIT_HEX_LAYER_ID], (index) => {
      if (stopClicked) return;
      const hex = hexes.current?.features[index];
      const pin = pinRef.current;
      if (!hex || !pin) return;
      const centre = hexCentre(hex);
      hexPopup = null;
      showPreview(undefined);
      surface.setPopup(null);
      // The trip's steps are in the sheet: open it.
      setSnap('half');
      setState((now) => ({
        ...now,
        mode: 'trip',
        ...(arrive ? { from: centre, to: pin } : { from: pin, to: centre }),
      }));
    });
    return () => {
      showPreview(undefined);
      hexOpen();
      stop();
      stopLines();
      stopClick();
      stopOpen();
      stopStops();
      vehicleOpen();
      stopVehicles();
      surface.setPopup(null);
    };
  }, [surface, exact, day, at, arrive, limit, search, liveStops, today, setState]);

  useEffect(() => {
    if (!ready) return;
    const shared = decodeTransitView(window.location.hash);
    frameNext.current = shared.camera === null && shared.from !== null;
  }, [ready]);
  useEffect(() => {
    const answer = mode === 'reach' ? reach.answer : plan.answer;
    if (!surface || !answer || !frameNext.current) return;
    frameNext.current = false;
    const points: LatLon[] =
      answer.type === 'reach'
        ? answer.hexes.features.flatMap(
            (hex) => hex.geometry.coordinates[0]?.map(([lon = 0, lat = 0]) => ({ lat, lon })) ?? [],
          )
        : (answer.journeys[0]?.legs.flatMap((leg) =>
            leg.kind === 'ride' ? leg.path.map(([lon = 0, lat = 0]) => ({ lat, lon })) : [],
          ) ?? []);
    surface.showAll([...points, ...(from ? [from] : []), ...(mode === 'trip' && to ? [to] : [])]);
  }, [surface, mode, reach.answer, plan.answer, from, to]);

  const tryExample = () => {
    frameNext.current = true;
    update({ from: EXAMPLE_FROM, to: mode === 'trip' ? EXAMPLE_TO : to });
  };

  // A route's timetable opens over the map, so the sheet makes room for it.
  useEffect(() => {
    if (lineChoice) setSnap('peek');
  }, [lineChoice]);

  const timeId = 'transit-time';
  return (
    <Workspace
      progress={current.loading && <MapProgress label={`Loading the ${DAY_LABELS[day].toLowerCase()} timetable`} />}
      sheet={{
        label: 'Transit options',
        snap,
        onSnap: setSnap,
        onCovered: setCovered,
        peek: (
          <TransitPeek
            mode={mode}
            arrive={arrive}
            hasStart={from !== null}
            hasEnd={to !== null}
            loading={current.loading}
            problem={current.problem}
            at={at}
            limit={limit}
            journey={mode === 'trip' ? (journeys[chosen] ?? null) : null}
            noWay={plan.answer !== null && journeys.length === 0}
            currency={info?.fares?.currency ?? null}
            onExample={tryExample}
            exampleDisabled={!ready}
          />
        ),
      }}
      panel={
        <>
          <div data-started={from !== null} className={PHONE.intro}>
            {children}
          </div>
          <div className="contents">
            {from && (
              // On the line of "How it works" above, which the heading draws at the left: with a start placed the steps
              // are hidden, so the heading is the title and that one link, and the row is pulled up beside it.
              <div className={`flex items-center justify-end gap-3 md:-mt-14 ${PHONE.share}`}>
                {/* Something to share or print: the map of where you can get, or a way chosen in a trip. */}
                {(mode === 'reach' || picked) && (
                  <ShareTransit
                    directions={picked ? journeyText(picked, nameOf(from), nameOf(to), info?.fares?.currency) : null}
                    onPrint={
                      picked ? () => printJourney(picked, nameOf(from), nameOf(to), info?.fares?.currency) : undefined
                    }
                  />
                )}
                <button
                  type="button"
                  className="min-h-10 cursor-pointer text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                  onClick={() => update({ from: null, to: null })}
                >
                  Clear
                </button>
              </div>
            )}

            <div className={`${PHONE.mode} md:border-t md:border-line md:pt-4`}>
              <Segmented<TransitMode>
                legend="What to show"
                showLegend={false}
                options={[
                  { value: 'reach', label: 'How far can I get' },
                  { value: 'trip', label: 'A to B' },
                ]}
                value={mode}
                onChange={(next) => update({ mode: next })}
              />
            </div>

            <div className={`flex flex-col gap-3 ${PHONE.when}`}>
              <Segmented<TransitWhen>
                legend="When"
                options={[
                  { value: 'now', label: 'Now' },
                  { value: 'leave', label: 'Leave at' },
                  { value: 'arrive', label: 'Arrive by' },
                ]}
                value={when}
                onChange={(next) => update({ when: next })}
              />
              {when === 'now' ? (
                <p className="text-sm text-muted">
                  Leaving at{' '}
                  <strong className="font-semibold text-ink tabular-nums">{timeKnown && formatClock(at * 60)}</strong>,
                  Seattle time, on the {day === 'weekday' ? 'weekday' : DAY_LABELS[day]} timetable.
                </p>
              ) : (
                <div className="grid grid-cols-[1fr_auto] items-end gap-3">
                  <Segmented<DayKind>
                    legend="Day"
                    showLegend={false}
                    options={DAY_KINDS.map((kind) => ({
                      value: kind,
                      label: kind === 'weekday' ? 'Weekday' : kind === 'saturday' ? 'Sat' : 'Sun',
                    }))}
                    value={chosenDay}
                    onChange={(next) => update({ day: next })}
                  />
                  <div className="flex flex-col">
                    <label htmlFor={timeId} className="sr-only">
                      {arrive ? 'Time to arrive by' : 'Time to leave'}
                    </label>
                    <input
                      id={timeId}
                      type="time"
                      step={300}
                      value={clockOf(chosenAt)}
                      onChange={(event) => {
                        const minutes = minutesOf(event.target.value);
                        if (minutes !== null) update({ at: minutes });
                      }}
                      className="h-11 rounded-xl border border-line bg-panel px-2.5 text-sm font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-accent"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className={PHONE.walk}>
              <SliderField
                label="Longest walk to a stop"
                heat
                name="Longest walk to a stop, in minutes"
                valueText={`${maxWalk} min`}
                min={WALK_RANGE.min}
                max={WALK_RANGE.max}
                step={WALK_RANGE.step}
                value={maxWalk}
                onChange={(next) => update({ walk: next })}
                ends={[`${WALK_RANGE.min} min`, `${WALK_RANGE.max} min`]}
                hint={
                  mode === 'reach' && maxWalk > BUILT_WALK_MINUTES
                    ? `Past ${BUILT_WALK_MINUTES} minutes from a stop, the walk on the map is measured hexagon to hexagon.`
                    : undefined
                }
              />
            </div>

            {mode === 'trip' && (
              <div className={PHONE.ends}>
                <TripEnds
                  from={from}
                  to={to}
                  fromName={nameOf(from)}
                  toName={nameOf(to)}
                  onFrom={(place) => choose('from', place)}
                  onTo={(place) => choose('to', place)}
                  onSwap={() => update({ from: to, to: from })}
                  onClear={(end) => update(end === 'from' ? { from: null } : { to: null })}
                  hint={() => ({ view: surface?.bounds() })}
                />
              </div>
            )}

            {!from && (
              <div className={`flex flex-col items-start gap-1 rounded-xl bg-tint px-4 py-3 text-sm ${PHONE.hint}`}>
                <p className="text-muted">
                  {mode === 'trip'
                    ? 'Type the two places, or click the map where you start, then where you are going.'
                    : arrive
                      ? 'Click the map where you need to be. Drag the pin to move it.'
                      : 'Click the map where you start from. Drag the pin to move it.'}
                </p>
                <button
                  type="button"
                  disabled={!ready}
                  className="min-h-11 cursor-pointer font-semibold text-accent underline underline-offset-4"
                  onClick={tryExample}
                >
                  {mode === 'trip'
                    ? 'Try Pike Place Market to the University of Washington'
                    : arrive
                      ? 'Try it to Pike Place Market, Seattle'
                      : 'Try it from Pike Place Market, Seattle'}
                </button>
              </div>
            )}

            {mode === 'reach' ? (
              <>
                <div className={PHONE.limit}>
                  <Segmented<number>
                    legend="Time limit"
                    options={LIMITS.map((minutes) => ({ value: minutes, label: `${minutes}` }))}
                    value={limit}
                    onChange={(next) => update({ limit: next })}
                  />
                </div>
                <div className={PHONE.departure}>
                  <Segmented<'typical' | 'exact'>
                    legend={arrive ? 'Arrival' : 'Departure'}
                    options={[
                      {
                        value: 'typical',
                        label: 'Typical',
                        hint: `Across ${TYPICAL_WINDOW} minutes of ${arrive ? 'arrivals' : 'departures'}`,
                      },
                      { value: 'exact', label: `Exactly ${clockOf(at)}` },
                    ]}
                    value={exact ? 'exact' : 'typical'}
                    onChange={(next) => update({ exact: next === 'exact' })}
                  />
                </div>
                <div className={`flex flex-col gap-5 ${PHONE.results}`}>
                  <ReachLegend limit={limit} exact={exact} arrive={arrive} samples={reach.answer?.samples ?? 0} />
                  {from && reach.answer && !reach.answer.nearStop && (
                    <p role="status" className="rounded-xl bg-tint px-4 py-3 text-sm">
                      No stop is within a {maxWalk}-minute walk. The timetable covers {REGION.name}.
                    </p>
                  )}
                </div>
              </>
            ) : (
              from && (
                <div className={PHONE.results}>
                  {to ? (
                    plan.answer && journeys.length === 0 ? (
                      <p role="status" className="rounded-xl bg-tint px-4 py-3 text-sm">
                        {arrive
                          ? `No way by transit arriving in the three hours before ${formatClock(at * 60)}.`
                          : `No way by transit within three hours of ${formatClock(at * 60)}.`}{' '}
                        {maxWalk < WALK_RANGE.max
                          ? 'Try a longer walk, or another time or day.'
                          : 'Try another time or day.'}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-3">
                        <JourneyList
                          journeys={journeys}
                          chosen={chosen}
                          onChoose={setChosen}
                          fares={info?.fares}
                          nowSeconds={when === 'now' && timeKnown ? at * 60 : undefined}
                        />
                        {plan.answer?.lastBack && (
                          <p className="rounded-xl bg-tint px-4 py-3 text-sm">
                            <span className="font-semibold">Last ride back to A</span> leaves B at{' '}
                            <span className="font-semibold tabular-nums">
                              {formatClock(plan.answer.lastBack.depart)}
                            </span>
                            {plan.answer.lastBack.depart >= SECONDS_PER_DAY ? ' (after midnight)' : ''} and arrives at{' '}
                            <span className="font-semibold tabular-nums">
                              {formatClock(plan.answer.lastBack.arrive)}
                            </span>
                            , on the timetable shown.
                          </p>
                        )}
                        {tripLive && <LiveNote status={tripLive} where="on your trip's routes" />}
                      </div>
                    )
                  ) : (
                    <p className="rounded-xl bg-tint px-4 py-3 text-sm text-muted">
                      Now type where you are going, or click it on the map.
                    </p>
                  )}
                </div>
              )
            )}

            <div className={`flex flex-col gap-2 ${PHONE.layers}`}>
              <SwitchRow
                icon={
                  <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" aria-hidden="true">
                    <path
                      d="M4 19c3-6 5-9 8-9s4 4 8-5M4 9c3 0 4 3 7 3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <circle cx="12" cy="10" r="1.8" fill="currentColor" />
                  </svg>
                }
                label="Transit lines"
                hint="Every route of the day. Click one for its timetable"
                checked={showLines}
                onChange={(checked) => update({ lines: checked })}
              />
              <SwitchRow
                icon={
                  <span className="relative flex size-5 shrink-0 items-center justify-center" aria-hidden="true">
                    {liveShown && (
                      <span className="absolute size-3.5 rounded-full bg-accent/30 motion-safe:animate-ping" />
                    )}
                    <span className={`size-2.5 rounded-full ${liveShown ? 'bg-accent' : 'bg-muted'}`} />
                  </span>
                }
                label="Live times"
                hint={
                  forced
                    ? 'On while a route or trip is shown: its vehicles and stops are live'
                    : 'Stops show when each bus and train is really due, from now'
                }
                checked={liveShown}
                disabled={forced}
                onChange={(checked) => update({ live: checked })}
              />
            </div>

            {info?.fares && (
              <div className={PHONE.fares}>
                <FaresCard fares={info.fares} />
              </div>
            )}

            {current.problem && (
              <p role="alert" className={`text-sm text-route ${PHONE.problem}`}>
                {current.problem}
              </p>
            )}

            <footer className={`flex flex-col gap-1.5 border-t border-line pt-3 text-xs text-muted ${PHONE.footer}`}>
              {info ? (
                <p>
                  Scheduled times for {formatDate(info.date)}, a typical{' '}
                  {info.kind === 'weekday' ? 'weekday' : DAY_LABELS[info.kind]}. Timetables run from{' '}
                  {formatDate(info.validFrom, false)} to {formatDate(info.validUntil, false)}. Reach and trips use the
                  timetable; the buses and trains of an open route or a chosen trip are shown where they are now, from
                  the agencies every 20 seconds.{' '}
                  {info.streets
                    ? `Walks follow the streets and paths, at ${formatSpeed(walkKmh, unit)}; change it under Settings.`
                    : 'Walks are estimated as straight lines, made longer.'}
                </p>
              ) : (
                <p>Scheduled and live times from King County Metro and Sound Transit.</p>
              )}
              <p>
                {REGION.credit}.{' '}
                {REGION.terms.map((term) => (
                  <a
                    key={term.url}
                    href={term.url}
                    rel="noopener"
                    className="underline underline-offset-2 hover:text-ink"
                  >
                    {term.label}
                  </a>
                ))}
                .
              </p>
            </footer>
          </div>
        </>
      }
      map={
        ready && (
          <div className="relative h-full">
            <MapCanvas
              basemap={basemap}
              onBasemapChange={(next) => update({ basemap: next })}
              scaleUnit={DISTANCE_UNITS[unit].scale}
              camera={camera ?? (from ? undefined : REGION_VIEW)}
              panelBeside
              label="Map"
              onSurface={setSurface}
            />
            {lineChoice && (
              // In the top right corner of the map, left of its buttons; across the bottom of the map on a phone.
              <div className="pointer-events-none absolute inset-x-2 bottom-[calc(var(--sheet-h)+0.5rem)] z-20 flex max-h-[calc(100%-var(--sheet-h)-4rem)] md:inset-x-auto md:top-4 md:right-16 md:bottom-auto md:max-h-[calc(100%-2rem)] md:w-[21rem]">
                <RouteTimetableCard
                  key={`${lineChoice.route}/${lineChoice.stop?.name ?? ''}`}
                  timetable={timetable.answer && !timetable.loading ? timetable.answer.timetable : undefined}
                  routes={lineChoice.routes}
                  route={lineChoice.route}
                  onRoute={(route) =>
                    setLineChoice((now) => (now ? { ...now, route, direction: now.stop ? -1 : 0 } : now))
                  }
                  direction={directionShown}
                  onDirection={(direction) => setLineChoice((now) => (now ? { ...now, direction } : now))}
                  from={at * 60}
                  dayLabel={DAY_LABELS[day]}
                  stop={lineChoice.stop ?? null}
                  onFocusStop={setFocusStop}
                  live={
                    cardLive && <LiveNote status={cardLive} where="this way" shown="on the map and the stops below" />
                  }
                  vehicles={(shownVehicles?.features ?? []).flatMap(({ properties, geometry }) =>
                    properties.route === lineChoice.route && properties.headsign === openDirection?.headsign
                      ? [
                          {
                            lon: geometry.coordinates[0] ?? 0,
                            lat: geometry.coordinates[1] ?? 0,
                            label: properties.label,
                            age: properties.age,
                          },
                        ]
                      : [],
                  )}
                  onClose={() => {
                    setLineChoice(null);
                    setFocusStop(null);
                  }}
                />
              </div>
            )}
          </div>
        )
      }
    />
  );
}
