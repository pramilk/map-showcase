import type { ReactNode } from 'react';

interface Props {
  panel: ReactNode;
  map: ReactNode;
}

/**
 * The tool page layout: a full-width map with the tool floating on it. On phones the map sits on top and the tool
 * follows in the page. The panel's width plus margins is PANEL_INSET_PX in the map code.
 */
export function Workspace({ panel, map }: Props) {
  return (
    <div className="relative flex flex-col border-b border-line md:block md:h-[calc(100svh-3.5rem)] md:min-h-[34rem]">
      <div className="h-[55svh] md:absolute md:inset-0 md:h-auto">{map}</div>
      <div className="flex flex-col gap-5 bg-panel p-5 md:absolute md:top-4 md:left-4 md:max-h-[calc(100%-2rem)] md:w-[22rem] md:overflow-y-auto md:rounded-2xl md:shadow-[0_1px_3px_rgb(15_35_25/0.12),0_12px_32px_rgb(15_35_25/0.16)]">
        {panel}
      </div>
    </div>
  );
}
