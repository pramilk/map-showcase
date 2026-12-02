import { useCallback, useEffect, useRef, useState } from 'react';
import { type Board, isSolved, LOCKED, moveGroup, placedCount, placeOf, raise, settle } from '../domain/board';
import { drawBoard, pieceAt, pinned, tableAt, type View } from '../services/drawBoard';
import type { Sprite } from '../services/sprites';

interface Props {
  board: Board;
  sprites: readonly Sprite[];
  /** The whole picture, to be shown faintly in the frame when peeking. */
  picture: CanvasImageSource;
  peek: boolean;
  /** Told after every piece is let go and every help: how many are in place, and whether that is all of them. */
  onProgress: (placed: number, solved: boolean) => void;
}

const MIN_SCALE = 0.15;
const MAX_SCALE = 6;
const COLORS = { frame: 'rgba(120, 140, 130, 0.14)', frameEdge: 'rgba(70, 95, 85, 0.55)' };
const BUTTON =
  'flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-panel px-3 text-sm font-semibold shadow-sm hover:bg-tint disabled:cursor-default disabled:opacity-40';

type Gesture =
  | { kind: 'piece'; group: number; x: number; y: number }
  | { kind: 'pan'; x: number; y: number }
  | { kind: 'pinch'; distance: number; turn: number; midX: number; midY: number; origin: View };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The table, drawn on a canvas, where pieces are moved by mouse or finger; two fingers or the wheel zoom it. */
export function PuzzleBoard({ board, sprites, picture, peek, onProgress }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<View>({ scale: 1, x: 0, y: 0, angle: 0 });
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const frame = useRef(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [loose, setLoose] = useState(board.pieces.length);
  const carried = useRef<number | null>(null);

  const tableWidth = board.frame.x * 2 + board.columns * board.cellWidth;
  const tableHeight = board.frame.y * 2 + board.rows * board.cellHeight;

  const draw = useCallback(() => {
    frame.current = 0;
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context || size.width === 0) return;
    drawBoard(
      context,
      board,
      sprites,
      view.current,
      { peek: peek ? picture : null, carried: carried.current, colors: COLORS },
      size.width,
      size.height,
      element.width / size.width,
    );
  }, [board, sprites, picture, peek, size]);
  const redraw = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(draw);
  }, [draw]);

  // The canvas is as big as its box, in device pixels.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  const fitView = useCallback(() => {
    if (size.width === 0) return;
    const scale = Math.min(size.width / tableWidth, size.height / tableHeight) * 0.97;
    view.current = {
      scale,
      angle: 0,
      x: (size.width - tableWidth * scale) / 2,
      y: (size.height - tableHeight * scale) / 2,
    };
    redraw();
  }, [size, tableWidth, tableHeight, redraw]);

  // Fitted once, when the size is first known; after that the visitor's own zoom is kept.
  const fitted = useRef(false);
  useEffect(() => {
    if (size.width > 0 && !fitted.current) {
      fitted.current = true;
      fitView();
    }
  }, [size, fitView]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || size.width === 0) return;
    const ratio = window.devicePixelRatio || 1;
    element.width = Math.round(size.width * ratio);
    element.height = Math.round(size.height * ratio);
    redraw();
  }, [size, redraw]);

  useEffect(redraw, [redraw]);
  useEffect(
    () => () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    },
    [],
  );

  const zoomAt = useCallback(
    (factor: number, x: number, y: number) => {
      const now = view.current;
      const scale = clamp(now.scale * factor, MIN_SCALE, MAX_SCALE);
      view.current = pinned({ ...now, scale }, tableAt(now, x, y), x, y);
      redraw();
    },
    [redraw],
  );

  /** Turns the table about the middle of what is shown. */
  const turn = useCallback(
    (radians: number) => {
      const now = view.current;
      const [x, y] = [size.width / 2, size.height / 2];
      view.current = pinned({ ...now, angle: now.angle + radians }, tableAt(now, x, y), x, y);
      redraw();
    },
    [size, redraw],
  );

  // The wheel zooms about the pointer; it is listened for by hand, as the page would otherwise scroll with it.
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  const local = (event: { clientX: number; clientY: number }) => {
    const rect = canvas.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };

  /** Lets go of the carried group: it joins its neighbours or its place if it is near, and the count is told. */
  const drop = useCallback(() => {
    const now = gesture.current;
    if (now?.kind !== 'piece') return;
    settle(board, now.group);
    carried.current = null;
    setLoose(board.pieces.length - placedCount(board));
    onProgress(placedCount(board), isSolved(board));
    redraw();
  }, [board, onProgress, redraw]);

  const down = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = local(event);
    pointers.current.set(event.pointerId, point);
    if (pointers.current.size === 2) {
      // A second finger: whatever was being carried is let go, and the two fingers zoom.
      drop();
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      gesture.current = {
        kind: 'pinch',
        distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        turn: Math.atan2(b.y - a.y, b.x - a.x),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        origin: { ...view.current },
      };
      return;
    }
    const context = canvas.current?.getContext('2d');
    const at = tableAt(view.current, point.x, point.y);
    const piece = context ? pieceAt(board, sprites, context, at.x, at.y) : null;
    if (piece && piece.group !== LOCKED) {
      raise(board, piece.group);
      carried.current = piece.group;
      gesture.current = { kind: 'piece', group: piece.group, x: point.x, y: point.y };
    } else gesture.current = { kind: 'pan', x: point.x, y: point.y };
    redraw();
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    const point = local(event);
    pointers.current.set(event.pointerId, point);
    const now = gesture.current;
    if (!now) return;
    if (now.kind === 'pinch') {
      if (pointers.current.size < 2) return;
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const scale = clamp((now.origin.scale * Math.hypot(a.x - b.x, a.y - b.y)) / now.distance, MIN_SCALE, MAX_SCALE);
      const angle = now.origin.angle + Math.atan2(b.y - a.y, b.x - a.x) - now.turn;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      view.current = pinned({ ...now.origin, scale, angle }, tableAt(now.origin, now.midX, now.midY), mid.x, mid.y);
    } else if (now.kind === 'piece') {
      const [dx, dy] = [point.x - now.x, point.y - now.y];
      const [cos, sin] = [Math.cos(view.current.angle), Math.sin(view.current.angle)];
      moveGroup(
        board,
        now.group,
        (dx * cos + dy * sin) / view.current.scale,
        (-dx * sin + dy * cos) / view.current.scale,
      );
      now.x = point.x;
      now.y = point.y;
    } else {
      view.current = { ...view.current, x: view.current.x + point.x - now.x, y: view.current.y + point.y - now.y };
      now.x = point.x;
      now.y = point.y;
    }
    redraw();
  };

  const up = (event: React.PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(event.pointerId);
    if (gesture.current?.kind === 'piece') drop();
    if (pointers.current.size === 0 || gesture.current?.kind !== 'piece') gesture.current = null;
    redraw();
  };

  /** Puts one loose piece in its place, for those who are stuck, or cannot drag. */
  const help = () => {
    const free = board.pieces.filter((piece) => piece.group !== LOCKED);
    const piece = free[Math.floor(Math.random() * free.length)];
    if (!piece) return;
    const place = placeOf(board, piece);
    moveGroup(board, piece.group, place.x - piece.x, place.y - piece.y);
    settle(board, piece.group);
    setLoose(board.pieces.length - placedCount(board));
    onProgress(placedCount(board), isSolved(board));
    redraw();
  };

  return (
    <div ref={box} className="relative size-full min-h-[22rem] touch-none overflow-hidden rounded-2xl bg-tint">
      <canvas
        ref={canvas}
        role="img"
        aria-label="The puzzle table. Drag pieces with a mouse or a finger; two fingers or the wheel zoom. The button below places a piece for you."
        className="size-full touch-none"
        style={{ touchAction: 'none' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <div className="absolute right-3 bottom-3 flex gap-2">
        <button
          type="button"
          className={BUTTON}
          aria-label="Zoom out"
          onClick={() => zoomAt(0.8, size.width / 2, size.height / 2)}
        >
          −
        </button>
        <button
          type="button"
          className={BUTTON}
          aria-label="Zoom in"
          onClick={() => zoomAt(1.25, size.width / 2, size.height / 2)}
        >
          +
        </button>
        <button type="button" className={BUTTON} aria-label="Turn the table left" onClick={() => turn(-Math.PI / 12)}>
          ⟲
        </button>
        <button type="button" className={BUTTON} aria-label="Turn the table right" onClick={() => turn(Math.PI / 12)}>
          ⟳
        </button>
        <button type="button" className={BUTTON} onClick={fitView}>
          Fit
        </button>
        <button type="button" className={BUTTON} disabled={loose === 0} onClick={help}>
          Place one for me
        </button>
      </div>
    </div>
  );
}
