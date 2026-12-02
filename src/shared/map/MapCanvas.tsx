import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BasemapPicker } from './BasemapPicker';
import type { BasemapId } from './basemaps';
import type { MapOptions } from './MapOptions';
import type { MapSurface } from './MapSurface';

interface Props extends MapOptions {
  /** Without it the map has no basemap picker, for a tool that sets the map's style itself. */
  onBasemapChange?: ((basemap: BasemapId) => void) | undefined;
  label: string;
  /** Called with the surface once the map exists, and with null when it is removed. */
  onSurface: (surface: MapSurface | null) => void;
}

export function MapCanvas({ label, onBasemapChange, onSurface, ...options }: Props) {
  const { basemap, scaleUnit } = options;
  const container = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<MapSurface | null>(null);
  // Read when the map is created, which happens once; later changes go through the surface.
  const latest = useRef<MapOptions>(options);
  latest.current = options;
  const [problem, setProblem] = useState<string | null>(null);
  const [controlSlot, setControlSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    import('./createMapSurface')
      .then(({ createMapSurface }) => {
        if (cancelled || !container.current) return;
        const surface = createMapSurface(container.current, latest.current);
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
    setProblem(null);
    surfaceRef.current?.setBasemap(basemap);
  }, [basemap]);

  useEffect(() => {
    surfaceRef.current?.setScaleUnit(scaleUnit);
  }, [scaleUnit]);

  return (
    <section aria-label={label} className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      {controlSlot &&
        onBasemapChange &&
        createPortal(<BasemapPicker value={basemap} onChange={onBasemapChange} />, controlSlot)}
      {problem && (
        <p
          role="alert"
          className="absolute inset-x-3 top-3 right-16 rounded-lg border border-line bg-panel p-3 text-sm md:left-[25rem]"
        >
          {problem}
        </p>
      )}
    </section>
  );
}
