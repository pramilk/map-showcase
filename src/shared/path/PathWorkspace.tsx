import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Workspace } from '../components/Workspace';
import type { LatLon } from '../geo/LatLon';
import type { Reverser } from '../geocode/Reverser';
import { useAddressNames } from '../geocode/useAddressNames';
import { MapCanvas } from '../map/MapCanvas';
import type { MapOverlay, MapSurface } from '../map/MapSurface';
import type { PopupContent } from '../map/PopupContent';
import { ROUTE_HANDLE_LAYER_ID, ROUTE_HOVER_LAYER_ID } from '../map/routeOverlay';
import { useMapInteraction } from '../map/useMapInteraction';
import { browserRouter } from '../routing/browserRouter';
import type { Router } from '../routing/RouteClient';
import { useDistanceUnit } from '../settings/useDistanceUnit';
import { AddPointForm } from './AddPointForm';
import { nearestOnPath, positionAt } from './alongPath';
import { cursorOverlay } from './cursorOverlay';
import { DISTANCE_UNITS, type DistanceUnit } from './distanceUnits';
import { GeoPath } from './GeoPath';
import { hoverText } from './hoverText';
import type { DrawnLeg } from './PathGeometry';
import { PointList } from './PointList';
import { pathOverlay } from './pathOverlay';
import { SearchProblem, SearchProgress } from './SearchProgress';
import { TravelPicker } from './TravelPicker';
import type { TravelChoice } from './travelChoice';
import { useDrawnPath } from './useDrawnPath';
import { useViewState } from './useViewState';
import type { ViewState } from './viewState';

export interface PathView {
  path: GeoPath;
  /** The legs as drawn: straight, or along the roads. */
  legs: readonly DrawnLeg[];
  unit: DistanceUnit;
  /** Adds a point at the end of the path. */
  addPoint: (point: LatLon) => void;
  /** Describe the place this far along the path; null for none. */
  setHover: (metres: number | null) => void;
}

/** What one tool adds to the workspace. */
export interface ToolView {
  /** What this tool says about the path, shown above the points. */
  summary: ReactNode;
  /** Extra popup rows about the place this far along the path. */
  details?: ((metres: number) => PopupContent['rows']) | undefined;
  /** Something extra for this tool to draw. */
  overlay?: MapOverlay | undefined;
}

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
  /** A hook that turns the path into this tool's content. Pass the same function on every render. */
  useTool: (view: PathView) => ToolView;
  /** How points are joined unless the address says otherwise. */
  defaultMode?: TravelChoice;
  router?: Router;
  /** Finds the address of each point. */
  reverser?: Pick<Reverser, 'addressAt'>;
}

/** A tool built on a path of points: click, type or drag them; the address keeps the whole view. */
export function PathWorkspace({ children, useTool, defaultMode = 'line', router = browserRouter, reverser }: Props) {
  const { state, setState, ready } = useViewState(defaultMode);
  const { route, basemap, camera, mode } = state;
  // Only once the page is ready, so that a link opened with points does not ask before its view is shown.
  const names = useAddressNames(ready ? route.points : [], reverser);
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const drawn = useDrawnPath(route, mode, router);
  const [hover, setHover] = useState<number | null>(null);
  const update = useCallback(
    (change: (current: ViewState) => Partial<ViewState>) => setState((current) => ({ ...current, ...change(current) })),
    [setState],
  );
  const addPoint = useCallback((point: LatLon) => update((current) => ({ route: current.route.add(point) })), [update]);
  const view = useMemo(
    () => ({ path: route, legs: drawn.legs, unit, addPoint, setHover }),
    [route, drawn.legs, unit, addPoint],
  );
  const { summary, overlay, details } = useTool(view);

  useMapInteraction(surface, {
    camera,
    points: route.points,
    dragLayerId: ROUTE_HANDLE_LAYER_ID,
    onCamera: useCallback((next) => update(() => ({ camera: next })), [update]),
    onClick: useCallback((point) => update((current) => ({ route: current.route.add(point) })), [update]),
    onDrag: useCallback(
      (index, point) => update((current) => ({ route: current.route.moveTo(index, point) })),
      [update],
    ),
  });

  useEffect(() => {
    surface?.setOverlay(pathOverlay(route, drawn.lines));
  }, [surface, route, drawn.lines]);

  useEffect(
    () =>
      surface?.onPointerOver(ROUTE_HOVER_LAYER_ID, (point) =>
        setHover(point ? (nearestOnPath(drawn.legs, point)?.metres ?? null) : null),
      ),
    [surface, drawn.legs],
  );

  useEffect(() => {
    const position = hover === null || route.points.length < 2 ? null : positionAt(drawn.legs, hover);
    surface?.setOverlay(cursorOverlay(position?.point ?? null));
    const text = position && hoverText(position, unit);
    surface?.setPopup(
      position && text
        ? { point: position.point, title: text.title, rows: [...text.rows, ...(details?.(position.metres) ?? [])] }
        : null,
    );
  }, [surface, hover, route, drawn.legs, unit, details]);

  // After the path, so it draws above it.
  useEffect(() => {
    if (overlay) surface?.setOverlay(overlay);
  }, [surface, overlay]);

  return (
    <Workspace
      progress={<SearchProgress searching={drawn.searching} />}
      panel={
        <>
          <div data-started={route.points.length > 0}>{children}</div>
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <div className="flex flex-wrap gap-2">
              <TravelPicker value={mode} path={route} onChange={(next) => update(() => ({ mode: next }))} />
            </div>
            <SearchProblem problem={drawn.problem} />
            {summary}
          </div>
          <PointList
            route={route}
            legs={drawn.legs}
            unit={unit}
            names={names}
            onRemove={(index) => update((current) => ({ route: current.route.removeAt(index) }))}
          />
          {route.isFull && <p className="text-sm">The limit is {GeoPath.MAX_POINTS} points.</p>}
          <AddPointForm
            disabled={!ready || route.isFull}
            onAdd={(point) => update((current) => ({ route: current.route.add(point) }))}
          />
          {route.points.length > 0 && (
            <button
              type="button"
              className="min-h-11 self-start text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
              onClick={() => update(() => ({ route: new GeoPath() }))}
            >
              Clear all points
            </button>
          )}
        </>
      }
      map={
        ready && (
          <MapCanvas
            basemap={basemap}
            onBasemapChange={(next) => update(() => ({ basemap: next }))}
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
