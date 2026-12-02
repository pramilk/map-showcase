import { createContext, type ReactNode, useCallback, useContext } from 'react';
import type { LatLon } from '../../../shared/geo/LatLon';
import { formatDistance } from '../../../shared/path/distanceUnits';
import { formatDuration } from '../../../shared/path/formatDuration';
import { totalMetres, totalSeconds } from '../../../shared/path/PathGeometry';
import { type PathView, PathWorkspace, type ToolView } from '../../../shared/path/PathWorkspace';
import type { Router } from '../../../shared/routing/RouteClient';
import type { ElevationSource } from '../../../shared/terrain/ElevationSource';
import { loadTerrainTile } from '../../../shared/terrain/loadTerrainTile';
import { TerrariumElevationSource } from '../../../shared/terrain/TerrariumElevationSource';
import { describeElevation } from '../domain/describeElevation';
import { describePlaceHeight } from '../domain/describePlaceHeight';
import { useElevationProfile } from '../hooks/useElevationProfile';
import { ElevationSummary } from './ElevationSummary';

/** Where heights come from. Tests provide their own. */
const Source = createContext<ElevationSource>(new TerrariumElevationSource(loadTerrainTile));

function useElevationTool({ path, legs, unit, setHover }: PathView): ToolView {
  const source = useContext(Source);
  const state = useElevationProfile(path, legs, source);
  const details = useCallback(
    (metres: number) => (state.status === 'ready' ? describeElevation(state.profile, metres, unit) : []),
    [state, unit],
  );
  const describePlace = useCallback(
    async (point: LatLon, zoom: number, signal: AbortSignal) =>
      describePlaceHeight(await source.elevationAt(point, zoom, signal), unit),
    [source, unit],
  );
  const seconds = totalSeconds(legs);
  return {
    details,
    describePlace,
    summary: (
      <>
        {legs.length > 0 && (
          <p className="text-sm text-muted tabular-nums">
            {formatDistance(totalMetres(legs), unit)}
            {seconds !== null && `, about ${formatDuration(seconds)}`}
          </p>
        )}
        <ElevationSummary state={state} unit={unit} onHover={(point) => setHover(point?.metres ?? null)} />
      </>
    ),
  };
}

interface Props {
  children: ReactNode;
  source?: ElevationSource;
  router?: Router;
}

export function ElevationWorkspace({ children, source, router }: Props) {
  const workspace = (
    <PathWorkspace
      useTool={useElevationTool}
      defaultMode="walk"
      defaultBasemap="terrain"
      rememberAs="elevation"
      {...(router && { router })}
    >
      {children}
    </PathWorkspace>
  );
  return source ? <Source value={source}>{workspace}</Source> : workspace;
}
