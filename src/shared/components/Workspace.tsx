import type { ReactNode } from 'react';

interface Props {
  panel: ReactNode;
  map: ReactNode;
}

/** The tool page layout: side panel and map. On phones the map sits on top. */
export function Workspace({ panel, map }: Props) {
  return (
    <div className="flex flex-col border-b border-line md:h-[calc(100svh-4.5rem)] md:min-h-[32rem] md:flex-row">
      <div className="flex flex-col gap-4 p-5 md:w-96 md:shrink-0 md:overflow-y-auto md:border-r md:border-line">
        {panel}
      </div>
      <div className="order-first h-[55svh] md:order-none md:h-auto md:flex-1">{map}</div>
    </div>
  );
}
