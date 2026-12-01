import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Workspace } from '../components/Workspace';
import { MapCanvas } from '../map/MapCanvas';
import type { MapOverlay, MapSurface } from '../map/MapSurface';
import { AddPointForm } from './AddPointForm';
import { type DistanceUnit, DISTANCE_UNITS } from './distanceUnits';
import { GeoPath } from './GeoPath';
import { PATH_HANDLE_LAYER_ID, pathOverlay } from './pathOverlay';
import { PointList } from './PointList';
import { UnitPicker } from './UnitPicker';
import { useViewState } from './useViewState';
import type { ViewState } from './viewState';

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
  /** What this tool says about the path, shown above the points. */
  summary: (path: GeoPath, unit: DistanceUnit) => ReactNode;
  /** Something extra for this tool to draw. */
  overlay?: MapOverlay | undefined;
}

/** A tool built on a path of points: click, type or drag them; the address keeps the whole view. */
export function PathWorkspace({ children, summary, overlay }: Props) {
  const { state, setState, ready } = useViewState();
  const { route, unit, basemap, camera } = state;
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const initial = useRef({ points: route.points, camera });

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
    surface?.setOverlay(pathOverlay(route));
  }, [surface, route]);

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
            <UnitPicker value={unit} onChange={(next) => update(() => ({ unit: next }))} />
            {summary(route, unit)}
          </div>
          <PointList
            route={route}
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
