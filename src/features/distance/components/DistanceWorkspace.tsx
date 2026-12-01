import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { DistanceRoute } from '../domain/DistanceRoute';
import { DISTANCE_UNITS } from '../domain/distanceUnits';
import type { ViewState } from '../domain/viewState';
import { useViewState } from '../hooks/useViewState';
import { ROUTE_HANDLE_LAYER_ID, routeOverlay } from '../services/routeOverlay';
import { AddPointForm } from './AddPointForm';
import { PointList } from './PointList';
import { TotalReadout } from './TotalReadout';
import { UnitPicker } from './UnitPicker';

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
}

export function DistanceWorkspace({ children }: Props) {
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
    const stopDrag = surface.onDrag(ROUTE_HANDLE_LAYER_ID, (index, point) =>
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
    surface?.setOverlay(routeOverlay(route));
  }, [surface, route]);

  return (
    <Workspace
      panel={
        <>
          {children}
          <div className="flex items-end justify-between gap-3 border-t border-line pt-4">
            <TotalReadout metres={route.totalMetres} unit={unit} />
            <UnitPicker value={unit} onChange={(next) => update(() => ({ unit: next }))} />
          </div>
          <PointList
            route={route}
            unit={unit}
            onRemove={(index) => update((current) => ({ route: current.route.removeAt(index) }))}
          />
          {route.isFull && <p className="text-sm">The limit is {DistanceRoute.MAX_POINTS} points.</p>}
          <AddPointForm
            disabled={!ready || route.isFull}
            onAdd={(point) => update((current) => ({ route: current.route.add(point) }))}
          />
          {route.points.length > 0 && (
            <button
              type="button"
              className="min-h-11 self-start text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
              onClick={() => update(() => ({ route: new DistanceRoute() }))}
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
