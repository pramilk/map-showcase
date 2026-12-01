import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import { PlaceSearch } from '../../../shared/gazetteer/PlaceSearch';
import type { LatLon } from '../../../shared/geo/LatLon';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { WORLD_CAMERA } from '../../../shared/map/worldCamera';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import type { CountryShape } from '../../../shared/world/worldCountries110m';
import { antipodalLand } from '../domain/antipodalLand';
import { antipodeOf, describeSide } from '../domain/antipode';
import {
  type AntipodeViewState,
  decodeAntipodeView,
  EMPTY_ANTIPODE,
  encodeAntipodeView,
} from '../domain/antipodeViewState';
import { AntipodeResult } from './AntipodeResult';
import { ANTIPODE_PIN_LAYER_ID, antipodeOverlay } from './antipodeOverlay';

/** Cities whose other sides make a good first look. */
const EXAMPLES = [
  { label: 'Madrid', point: { lat: 40.42, lon: -3.7 } },
  { label: 'Shanghai', point: { lat: 31.23, lon: 121.47 } },
  { label: 'New York', point: { lat: 40.71, lon: -74.01 } },
];
/** Wide enough to see the country around the place. */
const PLACE_ZOOM = 4;

export function AntipodeWorkspace({ children }: { children: ReactNode }) {
  const { state, setState, ready } = useFragmentState<AntipodeViewState>(
    EMPTY_ANTIPODE,
    decodeAntipodeView,
    encodeAntipodeView,
  );
  const { from, flipped, basemap, camera } = state;
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const unit = useDistanceUnit();
  /** The country outlines, which load after the page. */
  const [shapes, setShapes] = useState<readonly CountryShape[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    import('../../../shared/world/worldCountries110m').then(
      (module) => live && setShapes(module.WORLD_COUNTRIES),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  const to = useMemo(() => from && antipodeOf(from), [from]);
  const here = useMemo(() => from && shapes && describeSide(from, shapes), [from, shapes]);
  const there = useMemo(() => to && shapes && describeSide(to, shapes), [to, shapes]);
  const land = useMemo(() => (flipped && shapes ? antipodalLand(shapes) : []), [flipped, shapes]);

  const update = useCallback(
    (change: Partial<AntipodeViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );
  const place = useCallback((point: LatLon) => update({ from: point }), [update]);

  useMapInteraction(surface, {
    camera,
    points: [],
    dragLayerId: ANTIPODE_PIN_LAYER_ID,
    onCamera: useCallback((next) => update({ camera: next }), [update]),
    onClick: place,
    // Dragging the far pin moves yours to the opposite of where it is put.
    onDrag: useCallback((pin, point) => place(pin === 0 ? point : antipodeOf(point)), [place]),
  });

  useEffect(() => {
    surface?.setOverlay(antipodeOverlay(from, to, land));
  }, [surface, from, to, land]);

  const look = (point: LatLon) => surface?.fitTo([point], PLACE_ZOOM);
  const go = (point: LatLon) => {
    place(point);
    look(point);
  };
  const button = 'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint';

  return (
    <Workspace
      panel={
        <>
          <div data-started={from !== null}>{children}</div>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            <PlaceSearch onPlace={go} />
            {!from && (
              <div className="flex flex-col gap-2 rounded-xl bg-tint px-4 py-3 text-sm">
                <p className="text-muted">Or click the map, or start from a city:</p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLES.map(({ label, point }) => (
                    <button key={label} type="button" disabled={!ready} className={button} onClick={() => go(point)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {from && to && (
              <>
                <AntipodeResult to={to} here={here} there={there} unit={unit} />
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className={button} onClick={() => look(to)}>
                    See the other side
                  </button>
                  <button type="button" className={button} onClick={() => look(from)}>
                    Back to your side
                  </button>
                </div>
              </>
            )}
            {failed && (
              <p role="alert" className="text-sm text-route">
                The country outlines could not be loaded. Reload the page to try again.
              </p>
            )}
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4.5 accent-accent"
                checked={flipped}
                onChange={(event) => update({ flipped: event.target.checked })}
              />
              Draw the land from the other side, in orange
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {from && (
              <button
                type="button"
                className="min-h-11 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                onClick={() => update({ from: null })}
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
            camera={camera ?? WORLD_CAMERA}
            panelBeside
            label="Map"
            onSurface={setSurface}
          />
        )
      }
    />
  );
}
