import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { MapProgress } from '../../../shared/components/MapProgress';
import { Workspace } from '../../../shared/components/Workspace';
import type { LatLon } from '../../../shared/geo/LatLon';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { TRAVEL_MODES, type TravelMode } from '../../../shared/routing/travelModes';
import { paceOf, useTravelSpeeds } from '../../../shared/settings/speedPreference';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { MAX_MINUTES, MIN_MINUTES } from '../domain/reachModes';
import {
  decodeReachView,
  EMPTY_REACH,
  encodeReachView,
  orderedModes,
  type ReachViewState,
} from '../domain/reachViewState';
import { useReach } from '../hooks/useReach';
import { browserReachRouter } from '../services/browserReachRouter';
import type { ReachRouter } from '../services/ReachClient';
import { ReachResults } from './ReachResults';
import { REACH_PIN_LAYER_ID, reachOverlay } from './reachOverlay';

/** A well-known place to try it from. */
const EXAMPLE: LatLon = { lat: 47.6097, lon: -122.3422 };

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
  router?: ReachRouter;
}

export function ReachWorkspace({ children, router = browserReachRouter }: Props) {
  const { state, setState, ready } = useFragmentState<ReachViewState>(EMPTY_REACH, decodeReachView, encodeReachView);
  const { origin, minutes, modes, basemap, camera } = state;
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  // Walking and cycling at the speeds chosen under Settings.
  const speeds = useTravelSpeeds();
  const paces = { walk: paceOf('walk', speeds), bike: paceOf('bike', speeds) };
  const { areas, working, problem } = useReach(origin ? { origin, minutes, modes, paces } : null, router);

  const update = useCallback(
    (change: Partial<ReachViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );
  /** Whether the pin is being moved by hand, when the map must not move under it. */
  const dragging = useRef(false);
  const place = useCallback(
    (point: LatLon) => {
      dragging.current = false;
      update({ origin: point });
    },
    [update],
  );

  useMapInteraction(surface, {
    camera,
    points: origin ? [origin] : [],
    dragLayerId: REACH_PIN_LAYER_ID,
    onCamera: useCallback((next) => update({ camera: next }), [update]),
    onClick: place,
    onDrag: useCallback(
      (_index, point) => {
        dragging.current = true;
        update({ origin: point });
      },
      [update],
    ),
  });

  useEffect(() => {
    surface?.setOverlay(reachOverlay(origin, areas));
  }, [surface, origin, areas]);

  // Once all areas for a place are in, bring them into view, unless the address said where to look.
  const keepCamera = useRef(false);
  const shown = useRef('');
  useEffect(() => {
    if (ready) keepCamera.current = decodeReachView(window.location.hash).camera !== null;
  }, [ready]);
  useEffect(() => {
    if (!surface || working || areas.length === 0) return;
    const asked = JSON.stringify([origin, minutes, areas.map((area) => area.mode)]);
    if (asked === shown.current) return;
    shown.current = asked;
    if (keepCamera.current || dragging.current) {
      keepCamera.current = false;
      return;
    }
    const edge = areas.flatMap((area) => area.shape.coordinates.flatMap((polygon) => polygon[0] ?? []));
    surface.showAll(edge.map(([lon = 0, lat = 0]) => ({ lat, lon })));
  }, [surface, working, areas, origin, minutes]);

  const toggle = (mode: TravelMode) => {
    const next = modes.includes(mode) ? modes.filter((other) => other !== mode) : orderedModes([...modes, mode]);
    // One way of travelling stays on, so there is always something to show.
    if (next.length > 0) update({ modes: next });
  };
  const doing = working && modes[Math.min(working.done, modes.length - 1)];

  return (
    <Workspace
      progress={
        working &&
        doing && (
          <MapProgress
            label={`Working out how far you get: ${TRAVEL_MODES[doing].label.toLowerCase()}`}
            seconds={working.seconds}
            done={working.done}
            total={working.total}
          />
        )
      }
      panel={
        <>
          <div data-started={origin !== null}>{children}</div>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            {!origin && (
              <div className="flex flex-col items-start gap-1 rounded-xl bg-tint px-4 py-3 text-sm">
                <p className="text-muted">Click the map where you want to start from.</p>
                <button
                  type="button"
                  disabled={!ready}
                  className="min-h-11 font-semibold text-accent underline underline-offset-4"
                  onClick={() => {
                    place(EXAMPLE);
                    surface?.fitTo([EXAMPLE]);
                  }}
                >
                  Try it from Pike Place Market, Seattle
                </button>
              </div>
            )}
            <label className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between">
                <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">Travel time</span>
                <strong className="font-display text-2xl font-bold tracking-tight tabular-nums">{minutes} min</strong>
              </span>
              <input
                type="range"
                className="h-8 w-full accent-accent"
                min={MIN_MINUTES}
                max={MAX_MINUTES}
                value={minutes}
                aria-label="Travel time in minutes"
                onChange={(event) => update({ minutes: Number(event.target.value) })}
              />
            </label>
            <ReachResults modes={modes} areas={areas} unit={unit} onToggle={toggle} />
            {problem && (
              <p role="alert" className="text-sm text-route">
                {problem}
              </p>
            )}
            <p className="text-xs text-muted">Estimates without live traffic, timetables or ferries.</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {origin && (
              <button
                type="button"
                className="min-h-11 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                onClick={() => update({ origin: null })}
              >
                Clear
              </button>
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
            camera={camera ?? undefined}
            panelBeside
            label="Map"
            onSurface={setSurface}
          />
        )
      }
    />
  );
}
