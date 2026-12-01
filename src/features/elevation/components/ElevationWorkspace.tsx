import { type ReactNode, useMemo, useState } from 'react';
import type { GeoPath } from '../../../shared/path/GeoPath';
import type { DistanceUnit } from '../../../shared/path/distanceUnits';
import { PathWorkspace } from '../../../shared/path/PathWorkspace';
import { type ProfilePoint, useElevationProfile } from '../hooks/useElevationProfile';
import type { ElevationSource } from '../services/ElevationSource';
import { loadTerrainTile } from '../services/loadTerrainTile';
import { profileCursorOverlay } from '../services/profileCursorOverlay';
import { TerrariumElevationSource } from '../services/TerrariumElevationSource';
import { ElevationSummary } from './ElevationSummary';

const terrain = new TerrariumElevationSource(loadTerrainTile);

interface Props {
  children: ReactNode;
  source?: ElevationSource;
}

export function ElevationWorkspace({ children, source = terrain }: Props) {
  const [hovered, setHovered] = useState<ProfilePoint | null>(null);
  const overlay = useMemo(() => profileCursorOverlay(hovered?.point ?? null), [hovered]);

  return (
    <PathWorkspace
      overlay={overlay}
      summary={(path, unit) => <PathElevation path={path} unit={unit} source={source} onHover={setHovered} />}
    >
      {children}
    </PathWorkspace>
  );
}

/** A component, so that it can hold the loading state of the path it is given. */
function PathElevation(props: {
  path: GeoPath;
  unit: DistanceUnit;
  source: ElevationSource;
  onHover: (point: ProfilePoint | null) => void;
}) {
  const state = useElevationProfile(props.path, props.source);
  return <ElevationSummary state={state} unit={props.unit} onHover={props.onHover} />;
}
