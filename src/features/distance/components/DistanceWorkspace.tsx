import type { ReactNode } from 'react';
import { PathWorkspace } from '../../../shared/path/PathWorkspace';
import { TotalReadout } from './TotalReadout';

export function DistanceWorkspace({ children }: { children: ReactNode }) {
  return (
    <PathWorkspace summary={(route, unit) => <TotalReadout metres={route.totalMetres} unit={unit} />}>
      {children}
    </PathWorkspace>
  );
}
