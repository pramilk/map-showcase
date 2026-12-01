import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { DistanceRoute } from '../domain/DistanceRoute';
import { DISTANCE_UNITS, formatDistance } from '../domain/distanceUnits';
import type { ViewState } from '../domain/viewState';
import { useViewState } from '../hooks/useViewState';
import { routeOverlay } from '../services/routeOverlay';
import { AddPointForm } from './AddPointForm';
import { PointList } from './PointList';
import { UnitPicker } from './UnitPicker';

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
}

export function DistanceWorkspace({ children }: Props) {
  const { state, setState, ready } = useViewState();
  const { route, unit, basemap } = state;
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const initialPoints = useRef(route.points);

  const update = useCallback(
    (change: (current: ViewState) => Partial<ViewState>) => setState((current) => ({ ...current, ...change(current) })),
    [setState],
  );

  if (!surface) initialPoints.current = route.points;

  useEffect(() => {
    if (!surface) return;
    // Frame a shared link's points once, when the map first appears.
    surface.fitTo(initialPoints.current);
    return surface.onClick((point) => update((current) => ({ route: current.route.add(point) })));
  }, [surface, update]);

  useEffect(() => {
    surface?.setOverlay(routeOverlay(route));
  }, [surface, route]);

  return (
    <Workspace
      panel={
        <>
          {children}
          <AddPointForm
            disabled={!ready || route.isFull}
            onAdd={(point) => update((current) => ({ route: current.route.add(point) }))}
          />
          <p className="text-lg" aria-live="polite">
            Total: <strong>{formatDistance(route.totalMetres, unit)}</strong>
          </p>
          {route.isFull && <p className="text-sm">The limit is {DistanceRoute.MAX_POINTS} points.</p>}
          <PointList
            route={route}
            unit={unit}
            onRemove={(index) => update((current) => ({ route: current.route.removeAt(index) }))}
          />
          <button
            type="button"
            className="min-h-11 rounded-lg border border-line font-semibold disabled:opacity-50"
            disabled={route.points.length === 0}
            onClick={() => update(() => ({ route: new DistanceRoute() }))}
          >
            Clear all points
          </button>
          <UnitPicker value={unit} onChange={(next) => update(() => ({ unit: next }))} />
        </>
      }
      map={
        ready && (
          <MapCanvas
            basemap={basemap}
            onBasemapChange={(next) => update(() => ({ basemap: next }))}
            scaleUnit={DISTANCE_UNITS[unit].scale}
            label="Map"
            onSurface={setSurface}
          />
        )
      }
    />
  );
}
