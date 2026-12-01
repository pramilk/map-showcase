import type { ReactNode } from 'react';
import { totalMetres, totalSeconds } from '../../../shared/path/PathGeometry';
import { PathWorkspace, type PathView, type ToolView } from '../../../shared/path/PathWorkspace';
import { TotalReadout } from './TotalReadout';

const useDistanceTool = ({ legs, unit }: PathView): ToolView => ({
  summary: <TotalReadout metres={totalMetres(legs)} seconds={totalSeconds(legs)} unit={unit} />,
});

export function DistanceWorkspace({ children }: { children: ReactNode }) {
  return <PathWorkspace useTool={useDistanceTool}>{children}</PathWorkspace>;
}
