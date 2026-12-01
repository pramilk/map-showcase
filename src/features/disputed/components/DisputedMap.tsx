import { type MouseEvent, useEffect, useState } from 'react';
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
import { ZoomControls } from '../../../shared/svgmap/ZoomControls';
import { type BBox, project } from '../domain/mercatorUnits';

/** The world as drawn: Antarctica and the far Arctic left off. */
export const [, TOP] = project(0, 78);
export const [, BOTTOM] = project(0, -58);
export const WIDTH = 360;
export const HEIGHT = BOTTOM - TOP;

export interface Shape {
  id: string;
  d: string;
  color: string;
}

interface Props {
  countries: readonly Shape[];
  areas: readonly (Shape & { name: string })[];
  selected: string | null;
  /** Where to look, such as at the selected area; null shows the world. */
  focus: BBox | null;
  onSelect: (id: string) => void;
}

/** The view that shows a box of the Earth with room around it. */
function viewOf(focus: BBox | null): PanelView {
  if (!focus) return fullView(WIDTH, HEIGHT);
  const [west, south, east, north] = focus;
  const [x1, y1] = project(west, north);
  const [x2, y2] = project(east, south);
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(WIDTH / (x2 - x1), HEIGHT / (y2 - y1)) / 2.5));
  return { zoom, cx: (x1 + x2) / 2 + WIDTH / 2, cy: (y1 + y2) / 2 - TOP };
}

export function DisputedMap({ countries, areas, selected, focus, onSelect }: Props) {
  const [view, setView] = useState<PanelView>(() => viewOf(focus));
  useEffect(() => setView(viewOf(focus)), [focus]);
  const box = viewBoxOf(view, WIDTH, HEIGHT);
  const { zoom } = view;

  const zoomBy = (factor: number) => setView((v) => zoomPanel(v, factor, WIDTH, HEIGHT));
  const move = (dx: number, dy: number) => setView((v) => panPanel(v, -dx, -dy, WIDTH, HEIGHT));
  const reset = () => setView(fullView(WIDTH, HEIGHT));
  const drag = useDrag(box.width, move);
  const ref = useWheel((event) => {
    if (event.deltaY > 0 && zoom <= MIN_ZOOM) return;
    event.preventDefault();
    const xy = ref.current && clientToVirtual(box, ref.current.getBoundingClientRect(), event.clientX, event.clientY);
    const factor = event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP;
    // Zooms about the pointer.
    if (xy) {
      setView((v) => {
        const next = zoomPanel(v, factor, WIDTH, HEIGHT);
        const ratio = v.zoom / next.zoom;
        return { zoom: next.zoom, cx: xy[0] + (v.cx - xy[0]) * ratio, cy: xy[1] + (v.cy - xy[1]) * ratio };
      });
    }
  });

  const pick = (id: string) => (event: MouseEvent) => {
    event.stopPropagation();
    if (!drag.wasDrag()) onSelect(id);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <ZoomControls
          name="the map"
          zoom={zoom}
          max={MAX_ZOOM}
          onZoom={zoomBy}
          onReset={reset}
          canReset={zoom > MIN_ZOOM}
        />
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a map that is panned and clicked has no element of its own */}
      <svg
        ref={ref}
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        role="group"
        aria-label="World map of disputed areas. Arrow keys pan, plus and minus zoom, 0 resets. The list beside it chooses areas."
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keys that pan and zoom it need it focusable
        tabIndex={0}
        style={{ touchAction: zoom > MIN_ZOOM ? 'none' : 'pan-y' }}
        className="w-full rounded-xl border border-line bg-[#e4eef2] dark:bg-[#1b2a33]"
        onKeyDown={viewKeys((x, y) => move((x * box.width) / 10, (y * box.width) / 10), zoomBy, reset)}
        {...drag.handlers}
      >
        {/* The shapes are written in longitude and Mercator northing; this moves them onto the drawing. */}
        <g transform={`translate(${WIDTH / 2} ${-TOP})`}>
          {countries.map(({ id, d, color }) => (
            <path key={id} d={d} fill={color} stroke="#7d8a84" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
          ))}
          {areas.map(({ id, d, color, name }) => (
            // biome-ignore lint/a11y/noStaticElementInteractions: a shape on a map has no element of its own
            <path
              key={id}
              d={d}
              fill={color}
              stroke={id === selected ? '#14231e' : '#a33a00'}
              strokeWidth={id === selected ? 3 : 1}
              strokeDasharray={id === selected ? undefined : '3 2'}
              vectorEffect="non-scaling-stroke"
              className="cursor-pointer"
              onClick={pick(id)}
            >
              <title>{name}</title>
            </path>
          ))}
        </g>
      </svg>
    </div>
  );
}
