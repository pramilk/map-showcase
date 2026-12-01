import { createContext, type ReactNode, useCallback, useContext } from 'react';
import { totalMetres, totalSeconds } from '../../../shared/path/PathGeometry';
import { PathWorkspace, type PathView, type ToolView } from '../../../shared/path/PathWorkspace';
import { formatDistance } from '../../../shared/path/distanceUnits';
import { formatDuration } from '../../../shared/path/formatDuration';
import type { Router } from '../../../shared/routing/RouteClient';
import { describeElevation } from '../domain/describeElevation';
import { useElevationProfile } from '../hooks/useElevationProfile';
import type { ElevationSource } from '../services/ElevationSource';
import { loadTerrainTile } from '../services/loadTerrainTile';
import { TerrariumElevationSource } from '../services/TerrariumElevationSource';
import { ElevationSummary } from './ElevationSummary';

/** Where heights come from. Tests provide their own. */
const Source = createContext<ElevationSource>(new TerrariumElevationSource(loadTerrainTile));

function useElevationTool({ path, legs, unit, setHover }: PathView): ToolView {
  const state = useElevationProfile(path, legs, useContext(Source));
  const details = useCallback(
    (metres: number) => (state.status === 'ready' ? describeElevation(state.profile, metres, unit) : []),
    [state, unit],
  );
  const seconds = totalSeconds(legs);
  return {
    details,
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
    <PathWorkspace useTool={useElevationTool} defaultMode="walk" {...(router && { router })}>
      {children}
    </PathWorkspace>
  );
  return source ? <Source value={source}>{workspace}</Source> : workspace;
}
