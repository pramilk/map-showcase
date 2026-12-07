import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';

/** How much of the map the sheet covers on a phone: just its summary, about half, or nearly all. */
export type SheetSnap = 'peek' | 'half' | 'full';
const SNAPS: readonly SheetSnap[] = ['peek', 'half', 'full'];

export interface SheetOptions {
  /** What the sheet is about right now, in the strip that stays above the map when it is closed. */
  peek: ReactNode;
  /** Names the sheet for screen readers. */
  label: string;
  snap: SheetSnap;
  onSnap: (snap: SheetSnap) => void;
  /** Called with the pixels of the map the sheet covers at its resting height, so the map can keep its middle clear. */
  onCovered?: (pixels: number) => void;
}

interface Props {
  panel: ReactNode;
  map: ReactNode;
  progress?: ReactNode;
  sheet: SheetOptions;
}

/** The heights, as CSS: a closed sheet has room for a summary of two lines under its handle. */
const PEEK_REM = 7;
const HALF_SHARE = 0.55;
/** What full leaves of the map above the sheet, so the map is still there and a drag down can start from it. */
const FULL_GAP_REM = 3.25;
/** A drag shorter than this is a tap. */
const TAP_PX = 6;
/** A flick faster than this moves the sheet a whole step, in pixels per millisecond. */
const FLICK_PX_PER_MS = 0.5;

const WIDE = '(min-width: 768px)';
/** Whether the screen is wide; where a browser cannot say, it is taken to be. */
const isWide = () => window.matchMedia?.(WIDE).matches ?? true;
const subscribeWide = (notify: () => void) => {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener('change', notify);
  return () => query?.removeEventListener('change', notify);
};
/** Whether the screen is a phone's: the sheet is a sheet only there. Not a phone while the page is built. */
const usePhone = () =>
  useSyncExternalStore(
    subscribeWide,
    () => !isWide(),
    () => false,
  );

const remPx = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

/** The resting heights of the three snaps, in pixels, for a workspace this tall. */
export function sheetHeights(workspaceHeight: number, rem: number): Record<SheetSnap, number> {
  const peek = PEEK_REM * rem;
  return {
    peek,
    half: Math.max(peek, Math.round(workspaceHeight * HALF_SHARE)),
    full: Math.max(peek, workspaceHeight - FULL_GAP_REM * rem),
  };
}

/** The snap a drag ends at: the nearest height, or one step along for a quick flick. */
export function snapAfterDrag(
  height: number,
  heights: Record<SheetSnap, number>,
  velocity: number,
  current: SheetSnap,
): SheetSnap {
  const at = SNAPS.indexOf(current);
  if (Math.abs(velocity) > FLICK_PX_PER_MS) {
    // Positive velocity is upwards: the sheet grows.
    return SNAPS[Math.min(SNAPS.length - 1, Math.max(0, at + (velocity > 0 ? 1 : -1)))] ?? current;
  }
  return SNAPS.reduce((best, snap) =>
    Math.abs(heights[snap] - height) < Math.abs(heights[best] - height) ? snap : best,
  );
}

const SNAP_NAMES: Record<SheetSnap, string> = {
  peek: 'Open the options',
  half: 'Show more',
  full: 'Close the options',
};

/**
 * The tool page layout with the tool in a sheet. On a phone the map fills the screen under the header and the tool
 * is a sheet over its lower part: closed to a summary, half open, or nearly full, dragged by its handle. On wider
 * screens it is the same card floating over the map as `Workspace`, and the handle and summary are not shown.
 */
export function SheetWorkspace({ panel, map, progress, sheet }: Props) {
  const { peek, label, snap, onSnap, onCovered } = sheet;
  const root = useRef<HTMLDivElement>(null);
  const sheetEl = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; startHeight: number; at: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const phone = usePhone();

  // The map starts where the header ends, whatever its height, which differs by screen width.
  useLayoutEffect(() => {
    const set = () => {
      const element = root.current;
      if (!element) return;
      const top = element.getBoundingClientRect().top + window.scrollY;
      element.style.setProperty('--workspace-top', `${Math.round(top)}px`);
    };
    set();
    window.addEventListener('resize', set);
    return () => window.removeEventListener('resize', set);
  }, []);

  // Tell the map how much of it the sheet covers once it has settled, and again when the screen changes shape.
  useEffect(() => {
    const element = root.current;
    if (!element || !onCovered) return;
    const report = () => {
      const phone = !isWide();
      const heights = sheetHeights(element.clientHeight, remPx());
      // A full sheet covers the map: the middle is kept clear for a half one, the most it can be asked to hold.
      onCovered(phone ? heights[snap === 'full' ? 'half' : snap] : 0);
    };
    report();
    window.addEventListener('resize', report);
    return () => window.removeEventListener('resize', report);
  }, [snap, onCovered]);

  const heightsNow = useCallback(() => sheetHeights(root.current?.clientHeight ?? 0, remPx()), []);

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    const element = sheetEl.current;
    if (!element) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      startY: event.clientY,
      startHeight: element.offsetHeight,
      at: Date.now(),
      moved: false,
    };
    dragged.current = false;
  };
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    const element = sheetEl.current;
    if (!state || !element) return;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.abs(dy) < TAP_PX) return;
    if (!state.moved) {
      state.moved = true;
      element.style.transition = 'none';
    }
    const heights = heightsNow();
    element.style.height = `${Math.min(heights.full, Math.max(heights.peek, state.startHeight - dy))}px`;
  };
  const endDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    const element = sheetEl.current;
    drag.current = null;
    if (!state || !element) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (!state.moved) return;
    dragged.current = true;
    const height = element.offsetHeight;
    const velocity = (height - state.startHeight) / Math.max(1, Date.now() - state.at);
    element.style.transition = '';
    element.style.height = '';
    onSnap(snapAfterDrag(height, heightsNow(), velocity, snap));
  };

  // A tap, or Enter or Space on the handle: open it, and close it again from half or full.
  const onHandleClick = () => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    onSnap(snap === 'peek' ? 'half' : 'peek');
  };
  const onHandleKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowUp') onSnap(SNAPS[Math.min(2, SNAPS.indexOf(snap) + 1)] ?? snap);
    else if (event.key === 'ArrowDown') onSnap(SNAPS[Math.max(0, SNAPS.indexOf(snap) - 1)] ?? snap);
    else return;
    event.preventDefault();
  };

  // What the map's own controls and cards keep clear of at the bottom.
  const style = {
    '--sheet-h':
      snap === 'peek' ? `${PEEK_REM}rem` : snap === 'half' ? `${HALF_SHARE * 100}%` : `calc(100% - ${FULL_GAP_REM}rem)`,
    '--sheet-clear': snap === 'peek' ? `${PEEK_REM}rem` : `${HALF_SHARE * 100}%`,
  } as CSSProperties;

  return (
    <div
      ref={root}
      data-snap={snap}
      style={style}
      className="sheet-workspace relative border-b border-line max-md:h-[calc(100dvh-var(--workspace-top,5.6rem))] max-md:min-h-[28rem] md:block md:h-[calc(100svh-3.5rem)] md:min-h-[34rem]"
    >
      <div className="absolute inset-0">{map}</div>
      {progress && (
        <div className="pointer-events-none absolute inset-x-0 top-3 z-30 flex justify-center px-3 md:top-4">
          <div className="pointer-events-auto">{progress}</div>
        </div>
      )}
      <section
        ref={sheetEl}
        aria-label={label}
        className="absolute z-30 flex flex-col bg-panel max-md:inset-x-0 max-md:bottom-0 max-md:h-(--sheet-h) max-md:rounded-t-2xl max-md:shadow-[0_-6px_28px_rgb(15_35_25/0.2)] max-md:transition-[height] max-md:duration-200 max-md:ease-out motion-reduce:transition-none md:top-4 md:left-4 md:max-h-[calc(100%-2rem)] md:w-[22rem] md:overflow-y-auto md:rounded-2xl md:shadow-[0_1px_3px_rgb(15_35_25/0.12),0_12px_32px_rgb(15_35_25/0.16)]"
      >
        <div className="shrink-0 md:hidden">
          <button
            type="button"
            aria-expanded={snap !== 'peek'}
            aria-label={SNAP_NAMES[snap]}
            className="flex h-9 w-full touch-none items-center justify-center rounded-t-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onClick={onHandleClick}
            onKeyDown={onHandleKey}
          >
            <span className="h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
          </button>
          <div className="px-4 pt-1 pb-3">{peek}</div>
        </div>
        <div
          // Closed, what is in it is out of reach of the keyboard and screen readers as well as out of sight.
          inert={phone && snap === 'peek'}
          className="flex flex-col gap-5 border-t border-line p-5 max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto max-md:overscroll-contain md:border-t-0"
        >
          {panel}
        </div>
      </section>
    </div>
  );
}
