import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BasemapPicker } from './BasemapPicker';
import type { BasemapId } from './basemaps';
import type { MapSurface, ScaleUnit } from './MapSurface';

interface Props {
  basemap: BasemapId;
  onBasemapChange: (basemap: BasemapId) => void;
  scaleUnit: ScaleUnit;
  label: string;
  /** Called with the surface once the map exists, and with null when it is removed. */
  onSurface: (surface: MapSurface | null) => void;
}

export function MapCanvas({ basemap, onBasemapChange, scaleUnit, label, onSurface }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<MapSurface | null>(null);
  const latest = useRef({ basemap, scaleUnit });
  const [problem, setProblem] = useState<string | null>(null);
  const [controlSlot, setControlSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    import('./createMapSurface')
      .then(({ createMapSurface }) => {
        if (cancelled || !container.current) return;
        const surface = createMapSurface(container.current, latest.current.basemap, latest.current.scaleUnit);
        surface.onError(() => setProblem('Part of the map could not load. Try the "None (private)" map style.'));
        surfaceRef.current = surface;
        setControlSlot(surface.controlSlot);
        onSurface(surface);
      })
      .catch(() => setProblem('The map could not start. It needs a browser with WebGL.'));
    return () => {
      cancelled = true;
      surfaceRef.current?.destroy();
      surfaceRef.current = null;
      setControlSlot(null);
      onSurface(null);
    };
  }, [onSurface]);

  useEffect(() => {
    latest.current.basemap = basemap;
    setProblem(null);
    surfaceRef.current?.setBasemap(basemap);
  }, [basemap]);

  useEffect(() => {
    latest.current.scaleUnit = scaleUnit;
    surfaceRef.current?.setScaleUnit(scaleUnit);
  }, [scaleUnit]);

  return (
    <section aria-label={label} className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      {controlSlot && createPortal(<BasemapPicker value={basemap} onChange={onBasemapChange} />, controlSlot)}
      {problem && (
        <p
          role="alert"
          className="absolute inset-x-3 top-3 right-16 rounded-lg border border-line bg-panel p-3 text-sm"
        >
          {problem}
        </p>
      )}
    </section>
  );
}
