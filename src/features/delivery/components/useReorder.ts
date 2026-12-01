import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react';

/** Marks the rows that can change places. */
export const REORDER_ROW = 'data-reorder-row';

export interface ReorderHandle {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

/**
 * Dragging rows of a list into a new order by their handles, with mouse or finger, or the arrow keys. Returns the
 * handlers for a row's handle and the move in progress.
 */
export function useReorder(count: number, onMove: (from: number, to: number) => void) {
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);

  /** The row the pointer is over, judged by the middle of each. */
  const rowAt = (y: number) => {
    const rows = [...(list.current?.querySelectorAll(`[${REORDER_ROW}]`) ?? [])];
    const above = rows.filter((row) => {
      const { top, height } = row.getBoundingClientRect();
      return y > top + height / 2;
    }).length;
    return Math.min(above, count - 1);
  };
  const finish = () => {
    if (drag && drag.from !== drag.to) onMove(drag.from, drag.to);
    setDrag(null);
  };

  const handle = (position: number): ReorderHandle => ({
    onPointerDown: (event) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setDrag({ from: position, to: position });
    },
    onPointerMove: (event) => {
      if (drag) setDrag({ from: drag.from, to: rowAt(event.clientY) });
    },
    onPointerUp: finish,
    onPointerCancel: () => setDrag(null),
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
