import { createContext, type ReactNode, useCallback, useContext } from 'react';
import type { LatLon } from '../../../shared/geo/LatLon';
import { formatHeight } from '../../../shared/path/formatHeight';
import { totalMetres, totalSeconds } from '../../../shared/path/PathGeometry';
import { type PathView, PathWorkspace, type ToolView } from '../../../shared/path/PathWorkspace';
import type { ElevationSource } from '../../../shared/terrain/ElevationSource';
import { loadTerrainTile } from '../../../shared/terrain/loadTerrainTile';
import { TerrariumElevationSource } from '../../../shared/terrain/TerrariumElevationSource';
import { DestinationForm } from './DestinationForm';
import { TotalReadout } from './TotalReadout';

/** Where heights come from. Tests provide their own. */
const Source = createContext<ElevationSource>(new TerrariumElevationSource(loadTerrainTile));
/**
 * The detail a height on the route is read at: a street's worth, about 20 metres a pixel, which is as fine as the
 * height of a point on a road needs and one tile covers a few kilometres of it.
 */
const ROUTE_MAP_ZOOM = 11;

function useDistanceTool({ path, legs, unit, addPoint }: PathView): ToolView {
  const source = useContext(Source);
  // Asked only while the route is pointed at, so that nothing is fetched for a route nobody looks along.
  const laterDetails = useCallback(
    async (point: LatLon, signal: AbortSignal): Promise<[string, string][]> => {
      const metres = await source.elevationAt(point, ROUTE_MAP_ZOOM, signal);
      return [metres < 0 ? ['Below sea level', formatHeight(-metres, unit)] : ['Height', formatHeight(metres, unit)]];
    },
    [source, unit],
  );
  return {
    laterDetails,
    summary: (
      <>
        <TotalReadout metres={totalMetres(legs)} seconds={totalSeconds(legs)} unit={unit} />
        <DestinationForm from={path.isFull ? undefined : path.points.at(-1)} unit={unit} onAdd={addPoint} />
      </>
    ),
  };
}

export function DistanceWorkspace({ children, source }: { children: ReactNode; source?: ElevationSource }) {
  const workspace = (
    <PathWorkspace useTool={useDistanceTool} defaultMode="drive" rememberAs="distance">
      {children}
    </PathWorkspace>
  );
  return source ? <Source value={source}>{workspace}</Source> : workspace;
}
