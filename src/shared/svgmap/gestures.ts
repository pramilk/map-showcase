// Drag, wheel and keys for drawn (SVG) maps that move by changing what they show. A drag moves, a click picks.
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from 'react';
import { ZOOM_STEP } from '../projections/mapProjections';

/** Further than this, in screen pixels, a press is a drag and not a click. */
const CLICK_SLOP_PX = 4;
export const WHEEL_STEP = 1.25;

/** Pointer dragging reported in drawing units, remembering whether the press became a drag. */
export function useDrag(unitsAcross: number, onDrag: (dx: number, dy: number) => void) {
  const last = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const dragged = useRef(false);
  const end = () => {
    last.current = null;
  };
  return {
    /** True when the click that follows a release was really the end of a drag. */
    wasDrag: () => dragged.current,
    handlers: {
      onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
        if (event.button !== 0) return;
        dragged.current = false;
        last.current = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY };
      },
      onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
        const from = last.current;
        if (!from) return;
        const target = event.currentTarget;
        if (!dragged.current) {
          if (Math.hypot(event.clientX - from.startX, event.clientY - from.startY) < CLICK_SLOP_PX) return;
          dragged.current = true;
          target.setPointerCapture?.(event.pointerId);
        }
        const width = target.getBoundingClientRect().width;
        const units = width > 0 ? unitsAcross / width : 1;
        last.current = { ...from, x: event.clientX, y: event.clientY };
        onDrag((event.clientX - from.x) * units, (event.clientY - from.y) * units);
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}

/** Wheel zoom needs a listener that may stop the page scrolling, which React's own cannot. */
export function useWheel(onWheel: (event: WheelEvent) => void) {
  const ref = useRef<SVGSVGElement>(null);
  const handler = useRef(onWheel);
  handler.current = onWheel;
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const listen = (event: WheelEvent) => handler.current(event);
    element.addEventListener('wheel', listen, { passive: false });
    return () => element.removeEventListener('wheel', listen);
  }, []);
  return ref;
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/** Arrow keys move, + and − zoom, 0 goes back to the start. */
export const viewKeys =
  (move: (x: number, y: number) => void, zoomBy: (factor: number) => void, reset: () => void) =>
  (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    if (arrow) move(arrow[0], arrow[1]);
    else if (event.key === '+' || event.key === '=') zoomBy(ZOOM_STEP);
    else if (event.key === '-' || event.key === '_') zoomBy(1 / ZOOM_STEP);
    else if (event.key === '0') reset();
    else return;
    event.preventDefault();
  };
