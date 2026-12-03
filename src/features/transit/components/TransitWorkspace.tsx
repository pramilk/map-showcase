import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapProgress } from '../../../shared/components/MapProgress';
import { Workspace } from '../../../shared/components/Workspace';
import type { LatLon } from '../../../shared/geo/LatLon';
import { useAddressNames } from '../../../shared/geocode/useAddressNames';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { formatPoint } from '../../../shared/url/formatPoint';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { formatClock, formatDate } from '../domain/formatTime';
import type { Stop } from '../domain/journeys';
import { journeyText } from '../domain/journeyText';
import { directionFrom } from '../domain/routeTimetable';
import type { DayKind } from '../domain/transitDay';
import { TRANSIT_REGIONS, type TransitRegion } from '../domain/transitRegions';
import {
  clockOf,
  DAY_KINDS,
  decodeTransitView,
  EMPTY_TRANSIT,
  encodeTransitView,
  LIMITS,
  minutesOf,
  type TransitMode,
  type TransitViewState,
  TYPICAL_WINDOW,
} from '../domain/transitViewState';
import { useTransitSearch } from '../hooks/useTransitSearch';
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
} from '../services/transitMessages';
import { inkOn, JourneyList } from './JourneyList';
import { ReachLegend } from './ReachLegend';
import { RouteTimetableCard } from './RouteTimetableCard';
import { Segmented } from './Segmented';
import { ShareTransit } from './ShareTransit';
import { VEHICLE_NAMES } from './TransitIcons';
import { TripEnds } from './TripEnds';
import {
  hexOverlay,
  linesOverlay,
  pinOverlay,
  RIDE_FALLBACK,
  routeOverlay,
  stopsOverlay,
  TRANSIT_HEX_LAYER_ID,
  TRANSIT_LINE_LAYER_ID,
  TRANSIT_PIN_LAYER_ID,
  TRANSIT_STOPS_LAYER_ID,
  tripOverlay,
} from './transitOverlay';

const REGION = TRANSIT_REGIONS[0] as TransitRegion;
/** Public places to try it from: Pike Place Market, and the University of Washington. */
const EXAMPLE_FROM: LatLon = { lat: 47.6097, lon: -122.3422 };
const EXAMPLE_TO: LatLon = { lat: 47.6553, lon: -122.3035 };
const OPTIONS = 4;
/** The map opens on the region the timetable covers, not near the visitor: elsewhere there is nothing to show. */
const REGION_VIEW = { lon: REGION.centre[0], lat: REGION.centre[1], zoom: 10.5, bearing: 0, pitch: 0 };

const DAY_LABELS: Record<DayKind, string> = { weekday: 'Weekday', saturday: 'Saturday', sunday: 'Sunday' };
const LABEL = 'text-xs font-semibold tracking-[0.08em] text-muted uppercase';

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
  const { mode, from, to, day, at, limit, exact, lines: showLines, basemap, camera } = state;
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const update = useCallback(
    (change: Partial<TransitViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );

  const reachJob: TransitJob | null =
    mode === 'reach' && from
      ? {
          type: 'reach',
          region: REGION.id,
          kind: day,
          origin: from,
          leave: at * 60,
          windowMinutes: exact ? 0 : TYPICAL_WINDOW,
          maxMinutes: limit,
        }
      : null;
  const planJob: TransitJob | null =
    mode === 'trip' && from && to
      ? { type: 'plan', region: REGION.id, kind: day, from, to, leave: at * 60, count: OPTIONS }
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
  const timetableJob: TransitJob | null = lineChoice
    ? { type: 'timetable', region: REGION.id, kind: day, route: lineChoice.route }
    : null;
  const timetable = useTransitSearch<TimetableAnswer>(timetableJob, search);
  // Every stop, once the visitor has begun: not downloaded for a page only glanced at.
  const stopsJob: TransitJob | null =
    ready && (from || showLines) ? { type: 'stops', region: REGION.id, kind: day } : null;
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
    onClick: place,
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
  const routeLayer = useMemo(
    () => routeOverlay(openDirection, openTimetable?.route.color || RIDE_FALLBACK),
    [openDirection, openTimetable],
  );
  // Brought into view when it opens or turns round; opened from a stop, the map stays on the stop.
  const fromStop = Boolean(lineChoice?.stop);
  useEffect(() => {
    if (surface && openDirection && !fromStop) {
      surface.showAll(openDirection.path.map(([lon = 0, lat = 0]) => ({ lat, lon })));
    }
  }, [surface, openDirection, fromStop]);
  const journeyLayer = useMemo(
    () => tripOverlay(from, to, mode === 'trip' ? (journeys[chosen] ?? null) : null),
    [mode, from, to, journeys, chosen],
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
    surface.setOverlay(pinLayer);
  }, [surface, hexLayer, lineLayer, stopLayer, routeLayer, journeyLayer, pinLayer]);

  // Pointing at a line names it; pointing at a hexagon tells its times.
  const hexes = useRef(reach.answer?.hexes);
  hexes.current = reach.answer?.hexes;
  const hexRoutes = useRef(reach.answer?.routes);
  hexRoutes.current = reach.answer?.routes;
  const lineFeatures = useRef(lines.answer?.lines);
  lineFeatures.current = lines.answer?.lines;
  const stopNames = useRef(stops.answer?.stops);
  stopNames.current = stops.answer?.stops;
  useEffect(() => {
    if (!surface) return;
    let onLine = false;
    let onStop = -1;
    // What leaves a stop, asked for when it is pointed at, kept for when it is pointed at again.
    const known = new Map<number, StopAnswer>();
    const describeStop = (point: LatLon, answer: StopAnswer) => {
      const { name, lines: leaving } = answer.departures;
      surface.setPopup({
        point,
        title: name,
        // Each line and direction leaving here: its badge, where it goes, and its next departures.
        list: leaving.slice(0, 8).map(({ route, headsign, times }) => {
          const info = answer.routes[route];
          const color = info?.color || RIDE_FALLBACK;
          return {
            chip: { label: info?.name ?? '', color, ink: info?.textColor || inkOn(color) },
            text: headsign ? `to ${headsign}` : (info?.name ?? ''),
            // Each time kept whole on one line; the list breaks between them.
            detail: times.map((time) => formatClock(time).replace(' ', ' ')).join(' · '),
          };
        }),
        rows: [],
        note:
          leaving.length === 0
            ? `Nothing more leaves here after ${formatClock(at * 60)}.`
            : `${leaving.length > 8 ? `And ${leaving.length - 8} more. ` : ''}Click for the timetables.`,
      });
    };
    const stopStops = surface.onPointerOver(TRANSIT_STOPS_LAYER_ID, (point, index) => {
      onStop = point && index !== undefined ? index : -1;
      if (!point || index === undefined) {
        surface.setPopup(null);
        return;
      }
      const answer = known.get(index);
      if (answer) {
        describeStop(point, answer);
        return;
      }
      surface.setPopup({
        point,
        title: stopNames.current?.features[index]?.properties.name ?? 'Stop',
        rows: [],
        note: 'Finding what leaves here…',
      });
      search
        .run(
          { type: 'stop', region: REGION.id, kind: day, stop: index, from: at * 60 },
          new AbortController().signal,
          () => {},
        )
        .then((found) => {
          if (found.type !== 'stop') return;
          known.set(index, found);
          if (onStop === index) describeStop(point, found);
        })
        .catch(() => {});
    });
    // Every route that runs where the pointer is, as several often share a street.
    const stopLines = surface.onPointerOver(TRANSIT_LINE_LAYER_ID, (point, _index, all = []) => {
      if (onStop >= 0) return;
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
    // A click on a stop opens the timetables of the routes leaving it, at that stop. It is handled before a click on
    // the line under it, which it then stands in for.
    let stopClicked = false;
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
      stopClicked = true;
      setTimeout(() => {
        stopClicked = false;
      });
      const answer = known.get(index);
      if (answer) {
        openStop(index, answer);
        return;
      }
      search
        .run(
          { type: 'stop', region: REGION.id, kind: day, stop: index, from: at * 60 },
          new AbortController().signal,
          () => {},
        )
        .then((found) => {
          if (found.type !== 'stop') return;
          known.set(index, found);
          openStop(index, found);
        })
        .catch(() => {});
    });
    const stopClick = surface.onFeatureClick([TRANSIT_LINE_LAYER_ID], (_index, all) => {
      if (stopClicked) return;
      const here = routesAt(lineFeatures.current, all);
      const [first] = here;
      if (!first) return;
      setLineChoice({
        routes: here.map(({ routeIndex, route, color }) => ({ index: routeIndex, name: route, color })),
        route: first.routeIndex,
        direction: 0,
      });
    });
    const stop = surface.onPointerOver(
      TRANSIT_HEX_LAYER_ID,
      (point, index) => {
        if (onLine || onStop >= 0) return;
        const hex = index === undefined ? undefined : hexes.current?.features[index];
        if (!point || !hex) {
          surface.setPopup(null);
          return;
        }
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
        surface.setPopup({
          point,
          title: exact ? `Leaving at ${formatClock(at * 60)}` : 'Typical trip',
          lead: { value: `${Math.round(m)} min`, caption: via ? 'by transit and on foot' : 'on foot' },
          chips,
          rows: [],
          ...(!exact &&
            lo !== hi && {
              note:
                hi < 0
                  ? `From ${lo} min; some departures do not get there within ${limit} min.`
                  : `${lo} to ${hi} min, depending on when you leave`,
            }),
        });
        // A click on a hexagon is a click on the map: it moves the start there.
      },
      { passClicks: true },
    );
    return () => {
      stop();
      stopLines();
      stopClick();
      stopOpen();
      stopStops();
      surface.setPopup(null);
    };
  }, [surface, exact, day, at, limit, search]);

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

  const timeId = 'transit-time';
  return (
    <Workspace
      progress={current.loading && <MapProgress label={`Loading the ${DAY_LABELS[day].toLowerCase()} timetable`} />}
      panel={
        <>
          <div data-started={from !== null}>{children}</div>
          <div className="flex flex-col gap-5 border-t border-line pt-4">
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

            <div className="grid grid-cols-[1fr_auto] items-end gap-3">
              <Segmented<DayKind>
                legend="Day"
                options={DAY_KINDS.map((kind) => ({
                  value: kind,
                  label: kind === 'weekday' ? 'Weekday' : kind === 'saturday' ? 'Sat' : 'Sun',
                }))}
                value={day}
                onChange={(next) => update({ day: next })}
              />
              <div className="flex flex-col gap-1.5">
                <label htmlFor={timeId} className={`${LABEL} mb-1.5`}>
                  {mode === 'trip' ? 'Leave after' : 'Leave at'}
                </label>
                <input
                  id={timeId}
                  type="time"
                  step={300}
                  value={clockOf(at)}
                  onChange={(event) => {
                    const minutes = minutesOf(event.target.value);
                    if (minutes !== null) update({ at: minutes });
                  }}
                  className="h-11 rounded-xl border border-line bg-panel px-2.5 text-sm font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-accent"
                />
              </div>
            </div>

            {mode === 'trip' && (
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
            )}

            {!from && (
              <div className="flex flex-col items-start gap-1 rounded-xl bg-tint px-4 py-3 text-sm">
                <p className="text-muted">
                  {mode === 'trip'
                    ? 'Type the two places, or click the map where you start, then where you are going.'
                    : 'Click the map where you start from. Click again, or drag the pin, to move it.'}
                </p>
                <button
                  type="button"
                  disabled={!ready}
                  className="min-h-11 cursor-pointer font-semibold text-accent underline underline-offset-4"
                  onClick={tryExample}
                >
                  {mode === 'trip'
                    ? 'Try Pike Place Market to the University of Washington'
                    : 'Try it from Pike Place Market, Seattle'}
                </button>
              </div>
            )}

            {mode === 'reach' ? (
              <>
                <Segmented<number>
                  legend="Time limit"
                  options={LIMITS.map((minutes) => ({ value: minutes, label: `${minutes}` }))}
                  value={limit}
                  onChange={(next) => update({ limit: next })}
                />
                <Segmented<'typical' | 'exact'>
                  legend="Departure"
                  options={[
                    { value: 'typical', label: 'Typical', hint: `Across ${TYPICAL_WINDOW} minutes of departures` },
                    { value: 'exact', label: `Exactly ${clockOf(at)}` },
                  ]}
                  value={exact ? 'exact' : 'typical'}
                  onChange={(next) => update({ exact: next === 'exact' })}
                />
                <ReachLegend limit={limit} exact={exact} samples={reach.answer?.samples ?? 0} />
                {from && reach.answer && !reach.answer.nearStop && (
                  <p role="status" className="rounded-xl bg-tint px-4 py-3 text-sm">
                    No stop is within a 15-minute walk. The timetable covers {REGION.name}.
                  </p>
                )}
              </>
            ) : (
              from &&
              (to ? (
                plan.answer && journeys.length === 0 ? (
                  <p role="status" className="rounded-xl bg-tint px-4 py-3 text-sm">
                    No way by transit within three hours of {clockOf(at)}. Try another time or day.
                  </p>
                ) : (
                  <JourneyList journeys={journeys} chosen={chosen} onChoose={setChosen} />
                )
              ) : (
                <p className="rounded-xl bg-tint px-4 py-3 text-sm text-muted">
                  Now type where you are going, or click it on the map.
                </p>
              ))
            )}

            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 text-sm has-focus-visible:outline-2 has-focus-visible:outline-accent">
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
              <span className="flex flex-col">
                <span className="font-semibold">Transit lines</span>
                <span className="text-xs text-muted">Every route of the day. Click one for its timetable</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-checked={showLines}
                className="peer sr-only"
                checked={showLines}
                onChange={(event) => update({ lines: event.target.checked })}
              />
              <span
                aria-hidden="true"
                className="relative ml-auto h-6 w-10 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-accent after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-panel after:shadow after:transition-transform peer-checked:after:translate-x-4"
              />
            </label>

            {current.problem && (
              <p role="alert" className="text-sm text-route">
                {current.problem}
              </p>
            )}

            <footer className="flex flex-col gap-1.5 border-t border-line pt-3 text-xs text-muted">
              {info ? (
                <p>
                  Scheduled times for {formatDate(info.date)}, a typical{' '}
                  {info.kind === 'weekday' ? 'weekday' : DAY_LABELS[info.kind]}. Timetables run from{' '}
                  {formatDate(info.validFrom, false)} to {formatDate(info.validUntil, false)}. No live delays.{' '}
                  {info.streets
                    ? 'Walks follow the streets and paths, at 5 km/h.'
                    : 'Walks are estimated as straight lines, made longer.'}
                </p>
              ) : (
                <p>Scheduled times from King County Metro and Sound Transit. No live delays.</p>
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

            {from && (
              <div className="flex items-center justify-between gap-2">
                <ShareTransit
                  directions={
                    mode === 'trip' && journeys[chosen] ? journeyText(journeys[chosen], nameOf(from), nameOf(to)) : null
                  }
                />
                <button
                  type="button"
                  className="min-h-11 cursor-pointer text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                  onClick={() => update({ from: null, to: null })}
                >
                  Clear
                </button>
              </div>
            )}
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
              <div className="pointer-events-none absolute inset-x-2 bottom-2 z-20 flex max-h-[70%] md:inset-x-auto md:top-4 md:right-16 md:bottom-auto md:max-h-[calc(100%-2rem)] md:w-[21rem]">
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
                  onClose={() => setLineChoice(null)}
                />
              </div>
            )}
          </div>
        )
      }
    />
  );
}
