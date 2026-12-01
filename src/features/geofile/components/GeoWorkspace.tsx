import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import { DEFAULT_TRANSFORM } from '../../../shared/geodata/geoGeometry';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { UnitPicker } from '../../../shared/path/UnitPicker';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { decodeGeoView, EMPTY_GEO, encodeGeoView, type GeoViewState, MAX_LINKED_LENGTH } from '../domain/geoViewState';
import { useGeoAnalysis } from '../hooks/useGeoAnalysis';
import { browserGeoAnalyzer } from '../services/browserGeoAnalyzer';
import type { GeoReading } from '../services/GeoAnalyzer';
import { FeatureList } from './FeatureList';
import { GeoExport } from './GeoExport';
import { GeoReport } from './GeoReport';
import { GeoSource } from './GeoSource';
import { GEO_LAYER_IDS, geoOverlay } from './geoOverlay';

/** Closer than the usual limit: a file may describe a single building. */
const FIT_MAX_ZOOM = 17;

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
  reader?: GeoReading;
}

export function GeoWorkspace({ children, reader = browserGeoAnalyzer }: Props) {
  const { state, setState, ready } = useFragmentState<GeoViewState>(EMPTY_GEO, decodeGeoView, encodeGeoView);
  const { text, format, fixes, output, unit, basemap, camera } = state;
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const { analysis, reading, problem } = useGeoAnalysis({ text, format, fixes, output }, reader);
  const features = analysis?.collection.features;

  const update = useCallback(
    (change: Partial<GeoViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );

  useEffect(() => {
    if (!surface) return;
    const stops = [
      surface.onCamera((next) => update({ camera: next })),
      surface.onFeatureClick(GEO_LAYER_IDS, setSelected),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [surface, update]);

  useEffect(() => {
    if (camera) surface?.setCamera(camera);
  }, [surface, camera]);

  // A link with a camera is shown as it was shared; otherwise new data is brought into view.
  const keepCamera = useRef(false);
  useEffect(() => {
    if (ready) keepCamera.current = decodeGeoView(window.location.hash).camera !== null;
  }, [ready]);

  useEffect(() => {
    surface?.setOverlay(geoOverlay(features ?? [], selected));
  }, [surface, features, selected]);

  const shown = useRef('');
  useEffect(() => {
    const bbox = analysis?.summary.bbox;
    if (!surface || !bbox) return;
    const area = bbox.join();
    if (area === shown.current) return;
    shown.current = area;
    if (keepCamera.current) {
      keepCamera.current = false;
      return;
    }
    const [west, south, east, north] = bbox;
    surface.fitTo(
      [
        { lon: west, lat: south },
        { lon: east, lat: north },
      ],
      FIT_MAX_ZOOM,
    );
  }, [surface, analysis]);

  /** A whole new input is shown as written, with nothing selected. */
  const load = (next: string) => {
    keepCamera.current = false;
    shown.current = '';
    setSelected(null);
    update({ text: next, format: 'auto', fixes: DEFAULT_TRANSFORM });
  };

  return (
    <Workspace
      panel={
        <>
          <div data-started={text !== ''}>{children}</div>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            <GeoSource
              text={text}
              format={format}
              onText={(next) => {
                setSelected(null);
                update({ text: next });
              }}
              onLoad={load}
              onFormat={(next) => update({ format: next })}
            />
            {reading && (
              <p role="status" className="text-sm text-muted">
                Reading…
              </p>
            )}
            {problem && (
              <p role="alert" className="text-sm text-route">
                {problem}
              </p>
            )}
            {analysis && (
              <>
                <GeoReport analysis={analysis} unit={unit} fixes={fixes} onFixes={(next) => update({ fixes: next })} />
                {analysis.collection.features.length > 0 && (
                  <FeatureList
                    features={analysis.collection.features}
                    selected={selected}
                    unit={unit}
                    onSelect={setSelected}
                  />
                )}
                <GeoExport format={output} written={analysis.written} onFormat={(next) => update({ output: next })} />
              </>
            )}
            <p className="text-xs text-muted">
              Your data is read in this browser and not uploaded.
              {text.length > MAX_LINKED_LENGTH && ' It is too long to be part of the page link.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <UnitPicker value={unit} onChange={(next) => update({ unit: next })} />
            {text && (
              <button
                type="button"
                className="min-h-11 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                onClick={() => load('')}
              >
                Clear
              </button>
            )}
          </div>
        </>
      }
      map={
        ready && (
          <MapCanvas
            basemap={basemap}
            onBasemapChange={(next) => update({ basemap: next })}
            scaleUnit={DISTANCE_UNITS[unit].scale}
            camera={camera ?? undefined}
            panelBeside
            label="Map"
            onSurface={setSurface}
          />
        )
      }
    />
  );
}
