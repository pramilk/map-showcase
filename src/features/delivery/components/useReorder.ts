import { type KeyboardEvent, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Marks the rows that can change places, with a name for each that stays with it when it moves. */
export const REORDER_ROW = 'data-reorder-row';
const SLIDE_MS = 160;

export interface ReorderHandle {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

/** The items with the one at `from` moved to `to`. */
export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Rows that have changed order slide from where they were, instead of jumping. */
function useSlidingRows(list: { current: HTMLOListElement | null }) {
  const before = useRef({ order: '', tops: new Map<string, number>() });
  useLayoutEffect(() => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>(`[${REORDER_ROW}]`) ?? [])];
    const order = rows.map((row) => row.getAttribute(REORDER_ROW)).join(' ');
    const { order: last, tops } = before.current;
    const next = new Map<string, number>();
    for (const row of rows) {
      const key = row.getAttribute(REORDER_ROW) ?? '';
      // Layout position within the list: a row still sliding must not feed its offset back in.
      const top = row.offsetTop - (list.current?.offsetTop ?? 0);
      next.set(key, top);
      const was = tops.get(key);
      if (order === last || was === undefined || was === top || reducedMotion()) continue;
      row.animate?.([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], {
        duration: SLIDE_MS,
        easing: 'ease-out',
      });
    }
    before.current = { order, tops: next };
  });
}

/**
 * Dragging rows of a list into a new order by their handles, with mouse or finger, or the arrow keys. While a row is
 * dragged the others make way for it (`drag` says where it is); `onMove` is told once, when it is let go.
 */
export function useReorder(count: number, onMove: (from: number, to: number) => void) {
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  useSlidingRows(list);

  // The pointer is followed on the window, not the handle: moving a row re-inserts it, which ends pointer capture.
  useEffect(() => {
    if (!drag) return;
    /** Where the dragged row belongs for a pointer at this height, judged by the middle of each row. */
    const placeFor = (y: number) => {
      let edge = list.current?.getBoundingClientRect().top ?? 0;
      let row = 0;
      for (const child of list.current?.children ?? []) {
        const { offsetHeight } = child as HTMLElement;
        if (child.hasAttribute(REORDER_ROW)) {
          if (y < edge + offsetHeight / 2) break;
          row += 1;
        }
        edge += offsetHeight;
      }
      // Moving down, the row under the pointer sits one below the place being left.
      return Math.min(row > drag.to ? row - 1 : row, count - 1);
    };
    const follow = (event: globalThis.PointerEvent) => {
      const to = placeFor(event.clientY);
      if (to !== drag.to) setDrag({ from: drag.from, to });
    };
    const drop = () => {
      setDrag(null);
      if (drag.from !== drag.to) onMove(drag.from, drag.to);
    };
    const cancel = () => setDrag(null);
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
    };
  });

  const handle = (position: number): ReorderHandle => ({
    onPointerDown: (event) => {
      event.preventDefault();
      setDrag({ from: position, to: position });
    },
    onKeyDown: (event) => {
      const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      const to = position + step;
      if (to >= 0 && to < count) onMove(position, to);
    },
  });

  return { list, drag, handle };
}
