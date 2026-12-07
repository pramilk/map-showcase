import type { ReactNode } from 'react';
import { type SheetOptions, SheetWorkspace } from './SheetWorkspace';

interface Props {
  panel: ReactNode;
  map: ReactNode;
  /** For drawings, which on phones take the height they need and not the share of the screen a map gets. */
  tall?: boolean;
  /** What to show at the top centre of the map while the page waits for a calculation: a `MapProgress`, or nothing. */
  progress?: ReactNode;
  /** On phones, the tool is a sheet over the map rather than following it: see `SheetWorkspace`. */
  sheet?: SheetOptions;
}

/**
 * The tool page layout: a full-width map with the tool floating on it. On phones the map sits on top and the tool
 * follows in the page. The panel's width plus margins is PANEL_INSET_PX in the map code.
 */
export function Workspace({ panel, map, tall = false, progress, sheet }: Props) {
  if (sheet) return <SheetWorkspace panel={panel} map={map} progress={progress} sheet={sheet} />;
  return (
    <div className="relative flex flex-col border-b border-line md:block md:h-[calc(100svh-3.5rem)] md:min-h-[34rem]">
      <div className={`md:absolute md:inset-0 md:h-auto ${tall ? '' : 'h-[55svh]'}`}>{map}</div>
      {progress && (
        // Over the map, at the top and in the middle, and above the panel; it takes no clicks except its own.
        <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex justify-center px-3 md:top-4">
          <div className="pointer-events-auto">{progress}</div>
        </div>
      )}
      <div className="flex flex-col gap-5 bg-panel p-5 md:absolute md:top-4 md:left-4 md:max-h-[calc(100%-2rem)] md:w-[22rem] md:overflow-y-auto md:rounded-2xl md:shadow-[0_1px_3px_rgb(15_35_25/0.12),0_12px_32px_rgb(15_35_25/0.16)]">
        {panel}
      </div>
    </div>
  );
}
