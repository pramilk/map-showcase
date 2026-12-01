import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { totalMetres, totalSeconds } from '../../../shared/path/PathGeometry';
import { PathWorkspace, type PathView, type ToolView } from '../../../shared/path/PathWorkspace';
import { formatDistance } from '../../../shared/path/distanceUnits';
import { formatDuration } from '../../../shared/path/formatDuration';
import type { Router } from '../../../shared/routing/RouteClient';
import { type ProfilePoint, useElevationProfile } from '../hooks/useElevationProfile';
import type { ElevationSource } from '../services/ElevationSource';
import { loadTerrainTile } from '../services/loadTerrainTile';
import { profileCursorOverlay } from '../services/profileCursorOverlay';
import { TerrariumElevationSource } from '../services/TerrariumElevationSource';
import { ElevationSummary } from './ElevationSummary';

/** Where heights come from. Tests provide their own. */
const Source = createContext<ElevationSource>(new TerrariumElevationSource(loadTerrainTile));

function useElevationTool({ path, legs, unit }: PathView): ToolView {
  const state = useElevationProfile(path, legs, useContext(Source));
  const [hovered, setHovered] = useState<ProfilePoint | null>(null);
  const overlay = useMemo(() => profileCursorOverlay(hovered?.point ?? null), [hovered]);
  const seconds = totalSeconds(legs);
  return {
    overlay,
    summary: (
      <>
        {legs.length > 0 && (
          <p className="text-sm text-muted tabular-nums">
            {formatDistance(totalMetres(legs), unit)}
            {seconds !== null && `, about ${formatDuration(seconds)}`}
          </p>
        )}
        <ElevationSummary state={state} unit={unit} onHover={setHovered} />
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
