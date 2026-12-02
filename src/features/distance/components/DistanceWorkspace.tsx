import type { ReactNode } from 'react';
import { totalMetres, totalSeconds } from '../../../shared/path/PathGeometry';
import { type PathView, PathWorkspace, type ToolView } from '../../../shared/path/PathWorkspace';
import { DestinationForm } from './DestinationForm';
import { TotalReadout } from './TotalReadout';

const useDistanceTool = ({ path, legs, unit, addPoint }: PathView): ToolView => ({
  summary: (
    <>
      <TotalReadout metres={totalMetres(legs)} seconds={totalSeconds(legs)} unit={unit} />
      <DestinationForm from={path.isFull ? undefined : path.points.at(-1)} unit={unit} onAdd={addPoint} />
    </>
  ),
});

export function DistanceWorkspace({ children }: { children: ReactNode }) {
  return (
    <PathWorkspace useTool={useDistanceTool} defaultMode="drive" rememberAs="distance">
      {children}
    </PathWorkspace>
  );
}
