import { type MouseEvent, useState } from 'react';
import type { LatLon } from '../../../shared/geo/LatLon';
import {
  clientToVirtual,
  fullView,
  MAX_ZOOM,
  MIN_ZOOM,
  type PanelView,
  panPanel,
  viewBoxOf,
  zoomPanel,
} from '../../../shared/projections/mapProjections';
import { useDrag, useWheel, viewKeys, WHEEL_STEP } from '../../../shared/svgmap/gestures';
import { savePng, saveSvg } from '../../../shared/svgmap/saveImage';
import { ZoomControls } from '../../../shared/svgmap/ZoomControls';
import {
  exportOverlaySvg,
  OVERLAY_HEIGHT as H,
  type Overlay,
  overlayPoint,
  overlayXY,
  OVERLAY_WIDTH as W,
  zoomOverlayAt,
} from '../domain/globeViews';

interface Props {
  overlay: Overlay | null;
  from: LatLon | null;
  to: LatLon | null;
  onPick: (point: LatLon) => void;
}

const BUTTON =
  'min-h-10 cursor-pointer rounded-lg border border-line bg-panel px-3 text-sm font-semibold hover:bg-tint disabled:cursor-default disabled:opacity-40';

export function AntipodeWorldMap({ overlay, from, to, onPick }: Props) {
  const [view, setView] = useState<PanelView>(() => fullView(W, H));
  const [problem, setProblem] = useState<string | null>(null);
  const box = viewBoxOf(view, W, H);
  const { zoom } = view;

  const zoomBy = (factor: number) => setView((v) => zoomPanel(v, factor, W, H));
  /** Moves the map the way a drag of (dx, dy) map units would. */
  const move = (dx: number, dy: number) => setView((v) => panPanel(v, -dx, -dy, W, H));
  const reset = () => setView(fullView(W, H));
  const drag = useDrag(box.width, move);
  const at = (element: Element, x: number, y: number) => clientToVirtual(box, element.getBoundingClientRect(), x, y);
  const ref = useWheel((event) => {
    if (event.deltaY > 0 && zoom <= MIN_ZOOM) return;
    event.preventDefault();
    const xy = ref.current && at(ref.current, event.clientX, event.clientY);
    if (xy) setView((v) => zoomOverlayAt(v, event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, xy[0], xy[1]));
  });

  const click = (event: MouseEvent<SVGSVGElement>) => {
    if (drag.wasDrag()) return;
    const xy = at(event.currentTarget, event.clientX, event.clientY);
    const hit = xy && overlayPoint(xy[0], xy[1]);
    if (hit) onPick(hit);
  };

  const save = async (kind: 'svg' | 'png') => {
    if (!overlay) return;
    setProblem(null);
    const places = [from && { ...from, name: 'You' }, to && { ...to, name: 'Antipode' }].flatMap((p) => p || []);
    const svg = exportOverlaySvg(overlay, places);
    try {
      if (kind === 'svg') saveSvg(svg, 'antipode-map');
      else await savePng(svg, 'antipode-map', W, H);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };

  const marker = (point: LatLon, colour: string) => {
    const [x, y] = overlayXY(point);
    // Divided by the zoom, so the dot stays the same size on screen.
    return <circle cx={x} cy={y} r={8 / zoom} className={`stroke-white ${colour}`} strokeWidth={2 / zoom} />;
  };

  return (
    <section aria-label="World map" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Every land mass, and in orange its antipode</h2>
        <div className="flex flex-wrap items-center gap-1">
          <ZoomControls
            name="the world map"
            zoom={zoom}
            max={MAX_ZOOM}
            onZoom={zoomBy}
            onReset={reset}
            canReset={zoom > MIN_ZOOM}
          />
          <button type="button" className={BUTTON} disabled={!overlay} onClick={() => save('svg')}>
            Save SVG
          </button>
          <button type="button" className={BUTTON} disabled={!overlay} onClick={() => save('png')}>
            Save PNG
          </button>
        </div>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a map that is panned and clicked has no element of its own */}
      <svg
        ref={ref}
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        role="group"
        aria-label="World map with every land mass also drawn at its antipode. Arrow keys pan, plus and minus zoom, 0 resets."
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keys that pan and zoom it need it focusable
        tabIndex={0}
        style={{ touchAction: zoom > MIN_ZOOM ? 'none' : 'pan-y' }}
        className="aspect-[2] w-full cursor-crosshair rounded-xl border border-line bg-panel"
        onKeyDown={viewKeys((x, y) => move((x * box.width) / 10, (y * box.width) / 10), zoomBy, reset)}
        onClick={click}
        {...drag.handlers}
      >
        {overlay && (
          <>
            <path d={overlay.graticule} fill="none" className="stroke-line" vectorEffect="non-scaling-stroke" />
            <path d={overlay.land} className="fill-[#c5d2cb] dark:fill-[#3a4a43]" />
            <path
              d={overlay.antipodes}
              className="fill-[#e8590c]/40 stroke-[#a33a00] dark:stroke-[#ff9a5c]"
              strokeWidth="0.8"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
        {from && marker(from, 'fill-route')}
        {to && marker(to, 'fill-priority')}
      </svg>
      <p className="text-xs text-muted">
        Click the map or a globe to pick a place. Where orange covers grey, you could dig from land to land.
      </p>
      {problem && (
        <p role="alert" className="text-sm text-route">
          {problem}
        </p>
      )}
    </section>
  );
}
