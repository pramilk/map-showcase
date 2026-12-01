import type { MultiPolygon } from 'geojson';
import { type MouseEvent, useEffect, useMemo, useState } from 'react';
import type { LatLon } from '../../../shared/geo/LatLon';
import { clientToVirtual } from '../../../shared/projections/mapProjections';
import { useDrag, useWheel, viewKeys, WHEEL_STEP } from '../../../shared/svgmap/gestures';
import { ZoomControls } from '../../../shared/svgmap/ZoomControls';
import { GLOBE_MAX_ZOOM, GLOBE_SIZE, globePoint, globeXY, renderGlobe, rotateGlobe } from '../domain/globeViews';

interface Props {
  /** The globe starts centred above this place, which is marked on it. */
  point: LatLon;
  land: MultiPolygon | null;
  markerClass: string;
  title: string;
  /** What the globe shows, for those who cannot see it. */
  label: string;
  onPick: (point: LatLon) => void;
}

const BOX = { x: 0, y: 0, width: GLOBE_SIZE, height: GLOBE_SIZE };

export function AntipodeGlobe({ point, land, markerClass, title, label, onPick }: Props) {
  // Null follows the place; dragging gives the globe a centre of its own.
  const [turned, setTurned] = useState<LatLon | null>(null);
  const [zoom, setZoom] = useState(1);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new place turns the globe back to it
  useEffect(() => setTurned(null), [point.lat, point.lon]);

  const centre = turned ?? point;
  const { lat, lon } = centre;
  const globe = useMemo(() => (land ? renderGlobe({ lat, lon }, land, zoom) : null), [lat, lon, land, zoom]);
  const marker = globeXY(centre, point, zoom);

  const zoomBy = (factor: number) => setZoom((z) => Math.max(1, Math.min(GLOBE_MAX_ZOOM, z * factor)));
  const move = (dx: number, dy: number) => setTurned((current) => rotateGlobe(current ?? point, dx, dy, zoom));
  const reset = () => {
    setTurned(null);
    setZoom(1);
  };
  const drag = useDrag(GLOBE_SIZE, move);
  const ref = useWheel((event) => {
    // Zoomed all the way out, scrolling down moves the page as usual.
    if (event.deltaY > 0 && zoom <= 1) return;
    event.preventDefault();
    zoomBy(event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP);
  });

  const click = (event: MouseEvent<SVGSVGElement>) => {
    if (drag.wasDrag()) return;
    const xy = clientToVirtual(BOX, event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY);
    const hit = xy && globePoint(centre, xy[0], xy[1], zoom);
    if (hit) onPick(hit);
  };

  return (
    <figure className="flex min-w-0 flex-col items-center gap-1.5">
      {/* biome-ignore lint/a11y/useSemanticElements: a drawing that is turned and clicked has no element of its own */}
      <svg
        ref={ref}
        viewBox={`0 0 ${GLOBE_SIZE} ${GLOBE_SIZE}`}
        role="group"
        aria-label={`${label}. Arrow keys turn it, plus and minus zoom, 0 resets.`}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keys that turn and zoom it need it focusable
        tabIndex={0}
        // A finger scrolls the page past an untouched globe; once zoomed, every direction turns it.
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        className="aspect-square w-full max-w-72 cursor-grab active:cursor-grabbing"
        onKeyDown={viewKeys((x, y) => move(x * 24, y * 24), zoomBy, reset)}
        onClick={click}
        {...drag.handlers}
      >
        {globe && (
          <>
            <path d={globe.sphere} className="fill-panel stroke-line" />
            <path d={globe.graticule} fill="none" className="stroke-line" />
            <path d={globe.land} className="fill-[#c5d2cb] dark:fill-[#3a4a43]" />
          </>
        )}
        {marker && (
          <circle cx={marker[0]} cy={marker[1]} r="7" className={`stroke-white ${markerClass}`} strokeWidth="2" />
        )}
      </svg>
      <figcaption className="text-center text-sm font-semibold">{title}</figcaption>
      <ZoomControls
        name={label}
        zoom={zoom}
        max={GLOBE_MAX_ZOOM}
        onZoom={zoomBy}
        onReset={reset}
        canReset={zoom > 1 || turned !== null}
      />
    </figure>
  );
}
