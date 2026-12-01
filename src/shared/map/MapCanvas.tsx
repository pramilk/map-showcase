import { useEffect, useRef, useState } from 'react';
import type { BasemapId } from './basemaps';
import type { MapSurface } from './MapSurface';

interface Props {
  basemap: BasemapId;
  label: string;
  /** Called with the surface once the map exists, and with null when it is removed. */
  onSurface: (surface: MapSurface | null) => void;
}

export function MapCanvas({ basemap, label, onSurface }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<MapSurface | null>(null);
  const basemapRef = useRef(basemap);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    import('./createMapSurface')
      .then(({ createMapSurface }) => {
        if (cancelled || !container.current) return;
        const surface = createMapSurface(container.current, basemapRef.current);
        surface.onError(() => setProblem('Part of the map could not load. Try the "None (private)" basemap.'));
        surfaceRef.current = surface;
        onSurface(surface);
      })
      .catch(() => setProblem('The map could not start. It needs a browser with WebGL.'));
    return () => {
      cancelled = true;
      surfaceRef.current?.destroy();
      surfaceRef.current = null;
      onSurface(null);
    };
  }, [onSurface]);

  useEffect(() => {
    basemapRef.current = basemap;
    setProblem(null);
    surfaceRef.current?.setBasemap(basemap);
  }, [basemap]);

  return (
    <section aria-label={label} className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      {problem && (
        <p
          role="alert"
          className="absolute inset-x-3 top-3 right-14 rounded-lg border border-line bg-panel p-3 text-sm"
        >
          {problem}
        </p>
      )}
    </section>
  );
}
