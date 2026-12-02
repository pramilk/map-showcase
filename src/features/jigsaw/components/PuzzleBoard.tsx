import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type Board,
  isSolved,
  LOCKED,
  membersOf,
  moveGroup,
  placedCount,
  placeOf,
  raise,
  settle,
  turnGroup,
} from '../domain/board';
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
const COLORS = {
  frame: 'rgba(120, 140, 130, 0.14)',
  frameEdge: 'rgba(70, 95, 85, 0.55)',
  selected: 'rgba(255, 196, 0, 0.95)',
};
const BUTTON =
  'flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-panel px-3 text-sm font-semibold shadow-sm hover:bg-tint disabled:cursor-default disabled:opacity-40';
/** A press that moves less than this, in CSS pixels, is a tap, not a drag. */
const TAP_PX = 6;
/** How far an arrow key moves the chosen piece, in CSS pixels; with Shift, five times as far. */
const KEY_STEP_PX = 8;

type Point = { x: number; y: number };
type Gesture =
  | { kind: 'piece'; group: number; x: number; y: number; start: Point; moved: boolean }
  | { kind: 'pan'; x: number; y: number; start: Point; moved: boolean }
  | { kind: 'pinch'; distance: number; turn: number; midX: number; midY: number; origin: View };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * The table, drawn on a canvas. A piece is picked up by pressing on it, carried, and let go; the last one touched is
 * chosen, glows, and is what the turn buttons and the keys act on. Where the pieces are scattered turned, a tap on one
 * turns it. Dragging the table moves it; two fingers or the wheel zoom it.
 */
export function PuzzleBoard({ board, sprites, picture, peek, onProgress }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<View>({ scale: 1, x: 0, y: 0, angle: 0 });
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const frame = useRef(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [loose, setLoose] = useState(board.pieces.length);
  const carried = useRef<number | null>(null);
  /** The chosen group, kept in a ref for drawing and in state for the buttons. */
  const chosen = useRef<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  /** Until the first piece has been carried somewhere, a hint over the table says how. */
  const [learned, setLearned] = useState(false);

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
      { peek: peek ? picture : null, carried: carried.current, selected: chosen.current, colors: COLORS },
      size.width,
      size.height,
      element.width / size.width,
    );
  }, [board, sprites, picture, peek, size]);
  const redraw = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(draw);
  }, [draw]);

  const choose = useCallback(
    (group: number | null) => {
      const next = group === LOCKED ? null : group;
      chosen.current = next;
      setSelected(next);
      redraw();
    },
    [redraw],
  );

  // On a phone the table is above the panel, and the button that made the puzzle was further down: the new puzzle is
  // brought into view, rather than left off the top of the screen.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const { top, bottom } = element.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) element.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, []);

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

  const local = (event: { clientX: number; clientY: number }): Point => {
    const rect = canvas.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };

  const pieceUnder = (point: Point) => {
    const context = canvas.current?.getContext('2d');
    const at = tableAt(view.current, point.x, point.y);
    const piece = context ? pieceAt(board, sprites, context, at.x, at.y) : null;
    return piece && piece.group !== LOCKED ? piece : null;
  };

  const setCursor = (cursor: string) => {
    if (canvas.current && canvas.current.style.cursor !== cursor) canvas.current.style.cursor = cursor;
  };

  /** After a group has moved or turned: it joins its neighbours or its place if it is near, and the count is told. */
  const settleGroup = useCallback(
    (group: number) => {
      const result = settle(board, group);
      choose(result.locked ? null : result.group);
      setLoose(board.pieces.length - placedCount(board));
      onProgress(placedCount(board), isSolved(board));
      redraw();
    },
    [board, choose, onProgress, redraw],
  );

  /** Lets go of the carried group. */
  const drop = useCallback(() => {
    const now = gesture.current;
    if (now?.kind !== 'piece') return;
    carried.current = null;
    settleGroup(now.group);
  }, [settleGroup]);

  /** Turns the chosen group a quarter turn, about a point of the table or its own middle. */
  const turnChosen = useCallback(
    (by: 1 | -1, about?: Point) => {
      const group = chosen.current;
      if (group === null || membersOf(board, group).length === 0) return;
      turnGroup(board, group, by, about);
      raise(board, group);
      settleGroup(group);
    },
    [board, settleGroup],
  );

  const down = (event: React.PointerEvent<HTMLCanvasElement>) => {
    // A mouse has one pointer: anything left over is from a release that was never seen (let go outside the window),
    // and would make this press look like a second finger.
    if (event.pointerType === 'mouse' && pointers.current.size > 0) {
      pointers.current.clear();
      drop();
      gesture.current = null;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    const point = local(event);
    pointers.current.set(event.pointerId, point);
    if (pointers.current.size === 2) {
      // A second finger: whatever was being carried is let go, and the two fingers zoom and turn the table.
      drop();
      const [a, b] = [...pointers.current.values()] as [Point, Point];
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
    const piece = pieceUnder(point);
    if (piece) {
      raise(board, piece.group);
      carried.current = piece.group;
      choose(piece.group);
      gesture.current = { kind: 'piece', group: piece.group, x: point.x, y: point.y, start: point, moved: false };
    } else gesture.current = { kind: 'pan', x: point.x, y: point.y, start: point, moved: false };
    setCursor('grabbing');
    redraw();
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = local(event);
    if (!pointers.current.has(event.pointerId)) {
      // Only pointing, not pressing: the hand shows what can be picked up.
      if (event.pointerType === 'mouse') setCursor(pieceUnder(point) ? 'grab' : 'default');
      return;
    }
    pointers.current.set(event.pointerId, point);
    const now = gesture.current;
    if (!now) return;
    if (now.kind === 'pinch') {
      if (pointers.current.size < 2) return;
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      const scale = clamp((now.origin.scale * Math.hypot(a.x - b.x, a.y - b.y)) / now.distance, MIN_SCALE, MAX_SCALE);
      const angle = now.origin.angle + Math.atan2(b.y - a.y, b.x - a.x) - now.turn;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      view.current = pinned({ ...now.origin, scale, angle }, tableAt(now.origin, now.midX, now.midY), mid.x, mid.y);
    } else {
      if (Math.hypot(point.x - now.start.x, point.y - now.start.y) > TAP_PX) now.moved = true;
      if (now.kind === 'piece') {
        const [dx, dy] = [point.x - now.x, point.y - now.y];
        const [cos, sin] = [Math.cos(view.current.angle), Math.sin(view.current.angle)];
        moveGroup(
          board,
          now.group,
          (dx * cos + dy * sin) / view.current.scale,
          (-dx * sin + dy * cos) / view.current.scale,
        );
      } else {
        view.current = { ...view.current, x: view.current.x + point.x - now.x, y: view.current.y + point.y - now.y };
      }
      now.x = point.x;
      now.y = point.y;
    }
    redraw();
  };

  const up = (event: React.PointerEvent<HTMLCanvasElement>) => {
    // Called for a release, a cancel and a lost capture; only the first of them for a pointer counts.
    if (!pointers.current.delete(event.pointerId)) return;
    const now = gesture.current;
    if (now?.kind === 'piece') {
      if (now.moved) setLearned(true);
      drop();
      // A tap on a piece of a puzzle whose pieces are turned turns it, about the place tapped, so it stays under you.
      if (!now.moved && board.turned && event.type === 'pointerup') turnChosen(1, tableAt(view.current, now.x, now.y));
    } else if (now?.kind === 'pan' && !now.moved) choose(null);
    if (pointers.current.size === 0 || now?.kind !== 'piece') gesture.current = null;
    if (event.pointerType === 'mouse') setCursor(pieceUnder(local(event)) ? 'grab' : 'default');
    redraw();
  };

  /** Arrow keys move the chosen piece; R turns it; Escape lets it go. */
  const key = (event: React.KeyboardEvent<HTMLCanvasElement>) => {
    const group = chosen.current;
    if (event.key === 'Escape') return choose(null);
    if (group === null) return;
    if (board.turned && (event.key === 'r' || event.key === 'R' || event.key === 'e' || event.key === 'q')) {
      event.preventDefault();
      return turnChosen(event.key === 'q' || event.key === 'R' ? -1 : 1);
    }
    const arrows: Record<string, Point> = {
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
    };
    const arrow = arrows[event.key];
    if (!arrow) return;
    event.preventDefault();
    const step = (KEY_STEP_PX * (event.shiftKey ? 5 : 1)) / view.current.scale;
    // The keys move it as it looks on the screen, however the table is turned.
    const [cos, sin] = [Math.cos(view.current.angle), Math.sin(view.current.angle)];
    moveGroup(board, group, (arrow.x * cos + arrow.y * sin) * step, (-arrow.x * sin + arrow.y * cos) * step);
    raise(board, group);
    settleGroup(group);
  };

  /** Puts one loose piece in its place, for those who are stuck, or cannot drag. */
  const help = () => {
    const free = board.pieces.filter((piece) => piece.group !== LOCKED);
    const piece = free[Math.floor(Math.random() * free.length)];
    if (!piece) return;
    while (piece.turns !== 0) turnGroup(board, piece.group, 1);
    const place = placeOf(board, piece);
    moveGroup(board, piece.group, place.x - piece.x, place.y - piece.y);
    settleGroup(piece.group);
  };

  const turnHint = board.turned ? ' Tap a piece, press R or use the turn buttons to turn it.' : '';
  return (
    <div
      ref={box}
      className="relative size-full min-h-[22rem] scroll-mt-16 touch-none overflow-hidden rounded-2xl bg-tint"
    >
      <canvas
        ref={canvas}
        role="img"
        tabIndex={0}
        aria-label={`The puzzle table. Drag pieces with a mouse or a finger; two fingers or the wheel zoom. The piece last touched glows, and the arrow keys move it.${turnHint} The button below places a piece for you.`}
        className="size-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-accent"
        style={{ touchAction: 'none' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onPointerLeave={() => setCursor('default')}
        onKeyDown={key}
      />
      {!learned && (
        <p
          aria-hidden="true"
          className="pointer-events-none absolute top-3 left-1/2 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full bg-ink/85 px-4 py-2 text-center text-sm font-medium text-panel shadow-lg"
        >
          Press on a piece and drag it. Let go to put it down.
        </p>
      )}
      <div className="absolute right-3 bottom-3 flex flex-wrap justify-end gap-2">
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
        {board.turned && (
          <>
            <button
              type="button"
              className={BUTTON}
              aria-label="Turn the chosen piece left"
              title="Turn the chosen piece left (Q)"
              disabled={selected === null}
              onClick={() => turnChosen(-1)}
            >
              ⟲
            </button>
            <button
              type="button"
              className={BUTTON}
              aria-label="Turn the chosen piece right"
              title="Turn the chosen piece right (R)"
              disabled={selected === null}
              onClick={() => turnChosen(1)}
            >
              ⟳
            </button>
          </>
        )}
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
