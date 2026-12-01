import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Workspace } from '../components/Workspace';
import { MapCanvas } from '../map/MapCanvas';
import type { MapOverlay, MapSurface } from '../map/MapSurface';
import type { PopupContent } from '../map/PopupContent';
import { browserRouter } from '../routing/browserRouter';
import type { Router } from '../routing/RouteClient';
import { AddPointForm } from './AddPointForm';
import { nearestOnPath, positionAt } from './alongPath';
import { cursorOverlay } from './cursorOverlay';
import { type DistanceUnit, DISTANCE_UNITS } from './distanceUnits';
import { GeoPath } from './GeoPath';
import { hoverText } from './hoverText';
import type { DrawnLeg } from './PathGeometry';
import { PATH_HANDLE_LAYER_ID, PATH_HOVER_LAYER_ID, pathOverlay } from './pathOverlay';
import { PointList } from './PointList';
import { SearchProgress } from './SearchProgress';
import { TravelPicker } from './TravelPicker';
import type { TravelChoice } from './travelChoice';
import { UnitPicker } from './UnitPicker';
import { useDrawnPath } from './useDrawnPath';
import { useViewState } from './useViewState';
import type { ViewState } from './viewState';

export interface PathView {
  path: GeoPath;
  /** The legs as drawn: straight, or along the roads. */
  legs: readonly DrawnLeg[];
  unit: DistanceUnit;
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
}

/** A tool built on a path of points: click, type or drag them; the address keeps the whole view. */
export function PathWorkspace({ children, useTool, defaultMode = 'line', router = browserRouter }: Props) {
  const { state, setState, ready } = useViewState(defaultMode);
  const { route, unit, basemap, camera, mode } = state;
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const initial = useRef({ points: route.points, camera });
  const drawn = useDrawnPath(route, mode, router);
  const [hover, setHover] = useState<number | null>(null);
  const view = useMemo(() => ({ path: route, legs: drawn.legs, unit, setHover }), [route, drawn.legs, unit]);
  const { summary, overlay, details } = useTool(view);

  const update = useCallback(
    (change: (current: ViewState) => Partial<ViewState>) => setState((current) => ({ ...current, ...change(current) })),
    [setState],
  );

  if (!surface) initial.current = { points: route.points, camera };

  useEffect(() => {
    if (!surface) return;
    // A link with a camera restores it exactly; one with only points frames them.
    if (!initial.current.camera) surface.fitTo(initial.current.points);
    const stopCamera = surface.onCamera((next) => update(() => ({ camera: next })));
    const stopClick = surface.onClick((point) => update((current) => ({ route: current.route.add(point) })));
    const stopDrag = surface.onDrag(PATH_HANDLE_LAYER_ID, (index, point) =>
      update((current) => ({ route: current.route.moveTo(index, point) })),
    );
    return () => {
      stopCamera();
      stopClick();
      stopDrag();
    };
  }, [surface, update]);

  // Follows the address bar when it is edited; a camera the map reported itself changes nothing.
  useEffect(() => {
    if (camera) surface?.setCamera(camera);
  }, [surface, camera]);

  useEffect(() => {
    surface?.setOverlay(pathOverlay(route, drawn.legs));
  }, [surface, route, drawn.legs]);

  useEffect(
    () =>
      surface?.onPointerOver(PATH_HOVER_LAYER_ID, (point) =>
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
      panel={
        <>
          {children}
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <div className="flex flex-wrap gap-2">
              <TravelPicker value={mode} path={route} onChange={(next) => update(() => ({ mode: next }))} />
              <UnitPicker value={unit} onChange={(next) => update(() => ({ unit: next }))} />
            </div>
            <SearchProgress searching={drawn.searching} problem={drawn.problem} />
            {summary}
          </div>
          <PointList
            route={route}
            legs={drawn.legs}
            unit={unit}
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
