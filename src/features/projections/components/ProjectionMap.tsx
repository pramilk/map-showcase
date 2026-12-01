import type { MultiPolygon } from 'geojson';
import { type KeyboardEvent, type PointerEvent, useMemo, useState } from 'react';
import type { FeatureCollection } from '../../../shared/geodata/geoGeometry';
import {
  clientToVirtual,
  distortionAt,
  invertPoint,
  type ProjectionInfo,
  renderProjection,
} from '../../../shared/projections/mapProjections';
import { useDrag, viewKeys } from '../../../shared/svgmap/gestures';

interface Props {
  info: ProjectionInfo;
  centre: [number, number];
  tissot: boolean;
  graticule: boolean;
  land: MultiPolygon | null;
  data: FeatureCollection | null;
  /** Called as the map is turned. */
  onCentre: (centre: [number, number]) => void;
}

const wrap = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** One world map in one projection: drag to turn it, point at it to read how much it distorts there. */
export function ProjectionMap({ info, centre, tissot, graticule, land, data, onCentre }: Props) {
  const [lon, lat] = centre;
  const map = useMemo(
    () =>
      renderProjection({
        projection: info,
        centre: [lon, lat],
        layers: { land: true, graticule, tissot },
        land,
        overlay: data,
      }),
    [info, lon, lat, tissot, graticule, land, data],
  );
  const [reading, setReading] = useState<string | null>(null);
  const box = { x: 0, y: 0, width: map.width, height: map.height };
  // Only the views from above a point tilt; the others turn east and west.
  const tilts = info.family === 'Azimuthal';

  const turn = (dx: number, dy: number) => {
    const degrees = 360 / map.width;
    onCentre([
      Math.round(wrap(lon - dx * degrees)),
      tilts ? Math.max(-90, Math.min(90, Math.round(lat + dy * degrees))) : lat,
    ]);
  };
  const drag = useDrag(map.width, turn);

  const read = (event: PointerEvent<SVGSVGElement>) => {
    const xy = clientToVirtual(box, event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY);
    const place = xy && invertPoint(map.projection, xy[0], xy[1]);
    const distortion = place && distortionAt(map.projection, place[0], place[1]);
    setReading(
      place && distortion
        ? `${place[1].toFixed(0)}° lat, ${place[0].toFixed(0)}° lon: area × ${distortion.areaScale.toFixed(2)}, angles off by up to ${distortion.maxAngle.toFixed(0)}°`
        : null,
    );
  };

  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <strong>{info.name}</strong>
        <span className="text-xs text-muted tabular-nums">{reading ?? info.preserves}</span>
      </figcaption>
      {/* biome-ignore lint/a11y/useSemanticElements: a map that is turned by dragging has no element of its own */}
      <svg
        viewBox={`0 0 ${map.width} ${map.height}`}
        role="group"
        aria-label={`World map in the ${info.name} projection. Arrow keys turn it, 0 resets.`}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keys that turn it need it focusable
        tabIndex={0}
        style={{ touchAction: 'pan-y' }}
        className="max-h-[70svh] w-full cursor-grab active:cursor-grabbing"
        onKeyDown={(event: KeyboardEvent) =>
          viewKeys(
            (x, y) => turn(x * 24, y * 24),
            () => {},
            () => onCentre([0, 0]),
          )(event)
        }
        {...drag.handlers}
        onPointerMove={(event) => {
          drag.handlers.onPointerMove(event);
          read(event);
        }}
        onPointerLeave={() => setReading(null)}
      >
        <path d={map.sphere} className="fill-[#e4eef2] stroke-muted dark:fill-[#1b2a33]" strokeWidth="1" />
        <path d={map.graticule} fill="none" className="stroke-[#b9ccd6] dark:stroke-[#33454f]" strokeWidth="0.75" />
        <path d={map.land} className="fill-[#b4c6bc] dark:fill-[#4a5d53]" />
        <path d={map.tissot} className="fill-[#e8590c]/30 stroke-[#a33a00] dark:stroke-[#ff9a5c]" strokeWidth="0.75" />
        <path d={map.overlayArea} className="fill-[#1a73e8]/20 stroke-[#1a73e8]" strokeWidth="1.5" />
        <path d={map.overlayLine} fill="none" className="stroke-[#1a73e8]" strokeWidth="2" strokeLinejoin="round" />
        <path d={map.overlayPoint} className="fill-[#1a73e8] stroke-white" strokeWidth="1.5" />
      </svg>
    </figure>
  );
}
