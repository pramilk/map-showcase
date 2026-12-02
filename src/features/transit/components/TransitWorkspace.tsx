import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapProgress } from '../../../shared/components/MapProgress';
import { Workspace } from '../../../shared/components/Workspace';
import type { LatLon } from '../../../shared/geo/LatLon';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { formatDate } from '../domain/formatTime';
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
import type { LinesAnswer, PlanAnswer, ReachAnswer, TimetableInfo, TransitJob } from '../services/transitMessages';
import { JourneyList } from './JourneyList';
import { ReachLegend } from './ReachLegend';
import { Segmented } from './Segmented';
import { VEHICLE_NAMES } from './TransitIcons';
import {
  hexOverlay,
  linesOverlay,
  pinOverlay,
  TRANSIT_HEX_LAYER_ID,
  TRANSIT_LINE_LAYER_ID,
  TRANSIT_PIN_LAYER_ID,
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
  const current = mode === 'reach' ? reach : plan;
  const info: TimetableInfo | null = reach.answer?.info ?? plan.answer?.info ?? lines.answer?.info ?? null;

  const journeys = plan.answer?.journeys ?? [];
  // A new set of options opens on the first.
  const [choice, setChoice] = useState<{ answer: PlanAnswer | null; index: number }>({ answer: null, index: 0 });
  const chosen = choice.answer === plan.answer ? choice.index : 0;
  const setChosen = (index: number) => setChoice({ answer: plan.answer, index });

  // Clicking puts the start, then in a trip the end; a further click moves the end.
  const place = useCallback(
    (point: LatLon) =>
      setState((now) =>
        now.mode === 'trip' && now.from
          ? { ...now, to: point }
          : { ...now, from: point, ...(now.mode === 'reach' ? {} : { to: null }) },
      ),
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
    surface.setOverlay(journeyLayer);
    surface.setOverlay(pinLayer);
  }, [surface, hexLayer, lineLayer, journeyLayer, pinLayer]);

  // Pointing at a line names it; pointing at a hexagon tells its times.
  const hexes = useRef(reach.answer?.hexes);
  hexes.current = reach.answer?.hexes;
  const lineFeatures = useRef(lines.answer?.lines);
  lineFeatures.current = lines.answer?.lines;
  useEffect(() => {
    if (!surface) return;
    let onLine = false;
    const stopLines = surface.onPointerOver(TRANSIT_LINE_LAYER_ID, (point, index) => {
      const line = index === undefined ? undefined : lineFeatures.current?.features[index];
      onLine = Boolean(point && line);
      if (!point || !line) {
        surface.setPopup(null);
        return;
      }
      const { route, description, vehicle } = line.properties;
      surface.setPopup({
        point,
        title: /^\d/.test(route) ? `Route ${route}` : route,
        rows: [[VEHICLE_NAMES[vehicle], description || '']],
      });
    });
    const stop = surface.onPointerOver(TRANSIT_HEX_LAYER_ID, (point, index) => {
      if (onLine) return;
      const hex = index === undefined ? undefined : hexes.current?.features[index];
      if (!point || !hex) {
        surface.setPopup(null);
        return;
      }
      const { m, lo, hi } = hex.properties;
      surface.setPopup({
        point,
        title: `${Math.round(m)} min by transit and on foot`,
        rows: exact ? [] : [['Range', lo === hi ? `${lo} min` : `${lo}–${hi} min, by departure`]],
      });
    });
    return () => {
      stop();
      stopLines();
      surface.setPopup(null);
    };
  }, [surface, exact]);

  // The next answer is brought into view: for an example, or a shared link with no view of its own. A click or a drag
  // leaves the map where the visitor put it.
  const frameNext = useRef(false);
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

            {!from && (
              <div className="flex flex-col items-start gap-1 rounded-xl bg-tint px-4 py-3 text-sm">
                <p className="text-muted">
                  {mode === 'trip'
                    ? 'Click the map where you start, then where you are going.'
                    : 'Click the map where you start from.'}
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
                <p className="rounded-xl bg-tint px-4 py-3 text-sm text-muted">Now click where you are going.</p>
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
                <span className="text-xs text-muted">Every route of the day, in its own colour</span>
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
              <div className="flex justify-end">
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
          <MapCanvas
            basemap={basemap}
            onBasemapChange={(next) => update({ basemap: next })}
            scaleUnit={DISTANCE_UNITS[unit].scale}
            camera={camera ?? (from ? undefined : REGION_VIEW)}
            panelBeside
            label="Map"
            onSurface={setSurface}
          />
        )
      }
    />
  );
}
