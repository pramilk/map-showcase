import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import { Workspace } from '../../../shared/components/Workspace';
import type { LatLon } from '../../../shared/geo/LatLon';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { WORLD_CAMERA } from '../../../shared/map/worldCamera';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { formatArea } from '../../../shared/path/formatArea';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import type { CountryShape } from '../../../shared/world/worldCountries110m';
import {
  COLORS,
  compareAreas,
  homeOf,
  MAX_CENTRE_LAT,
  mercatorStretch,
  PRESETS,
  trueAreaKm2,
} from '../domain/countrySize';
import { decodeSizeView, EMPTY_SIZE, encodeSizeView, MAX_PLACED, type SizeViewState } from '../domain/sizeViewState';
import { SIZE_LAYER_ID, sizeOverlay } from './sizeOverlay';

const BUTTON = 'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint';

export function CountryWorkspace({ children }: { children: ReactNode }) {
  const { state, setState, ready } = useFragmentState<SizeViewState>(EMPTY_SIZE, decodeSizeView, encodeSizeView);
  const { placed, basemap, camera } = state;
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const [shapes, setShapes] = useState<ReadonlyMap<string, CountryShape>>(new Map());
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    import('../../../shared/world/worldCountries110m').then(
      (module) => live && setShapes(new Map(module.WORLD_COUNTRIES.map((shape) => [shape.id, shape]))),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  const sorted = useMemo(() => [...shapes.values()].sort((a, b) => a.name.localeCompare(b.name)), [shapes]);
  const update = useCallback(
    (change: (current: SizeViewState) => Partial<SizeViewState>) =>
      setState((current) => ({ ...current, ...change(current) })),
    [setState],
  );
  const drag = useCallback(
    (index: number, { lat, lon }: LatLon) =>
      update(({ placed }) => ({
        placed: placed.map((item, i) =>
          i === index ? { ...item, centre: [lon, Math.max(-MAX_CENTRE_LAT, Math.min(MAX_CENTRE_LAT, lat))] } : item,
        ),
      })),
    [update],
  );

  useEffect(() => {
    if (!surface) return;
    const stops = [surface.onCamera((next) => update(() => ({ camera: next }))), surface.onDrag(SIZE_LAYER_ID, drag)];
    return () => {
      for (const stop of stops) stop();
    };
  }, [surface, update, drag]);

  useEffect(() => {
    if (camera) surface?.setCamera(camera);
  }, [surface, camera]);

  useEffect(() => {
    surface?.setOverlay(sizeOverlay(placed, shapes));
  }, [surface, placed, shapes]);

  const countries = placed.flatMap(({ id, centre }, index) => {
    const shape = shapes.get(id);
    if (!shape) return [];
    const [, lat] = centre ?? homeOf(shape);
    return [
      { index, name: shape.name, km2: trueAreaKm2(shape), stretch: mercatorStretch(lat), moved: centre !== null },
    ];
  });
  const [first, second] = countries;
  const area = (km2: number) => formatArea(km2 * 1_000_000, unit);

  return (
    <Workspace
      panel={
        <>
          <div data-started={placed.length > 0}>{children}</div>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            <select
              aria-label="Add a country"
              disabled={!ready || sorted.length === 0 || placed.length >= MAX_PLACED}
              className="min-h-11 w-full rounded-xl border border-line bg-panel px-3 text-sm font-semibold"
              value=""
              onChange={(event) => {
                const id = event.target.value;
                update(({ placed }) => ({ placed: [...placed, { id, centre: null }] }));
              }}
            >
              <option value="" disabled>
                Add a country…
              </option>
              {sorted.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            {placed.length === 0 && (
              <div className="flex flex-col gap-2 rounded-xl bg-tint px-4 py-3 text-sm">
                <p className="text-muted">Add a country and drag it somewhere else, or try:</p>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map(({ label, items }) => (
                    <button
                      key={label}
                      type="button"
                      disabled={!ready}
                      className={BUTTON}
                      onClick={() => update(() => ({ placed: items }))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {first && second && (
              <p role="status" className="rounded-xl bg-tint px-4 py-3 font-display font-bold">
                {compareAreas(first, second)}
              </p>
            )}
            <ul aria-label="Countries on the map">
              {countries.map(({ index, name, km2, stretch, moved }) => (
                <li key={`${index}-${name}`} className="flex items-center gap-2 border-b border-line py-2 text-sm">
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-sm"
                    style={{ background: COLORS[index] }}
                  />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate">{name}</strong>
                    <span className="text-xs text-muted tabular-nums">
                      {area(km2)} ·{' '}
                      {stretch < 1.05
                        ? 'true to scale here'
                        : `drawn ${stretch.toFixed(stretch < 10 ? 1 : 0)}× too big here`}
                    </span>
                  </span>
                  {moved && (
                    <button
                      type="button"
                      className="min-h-10 text-xs font-semibold text-accent underline underline-offset-4"
                      onClick={() =>
                        update(({ placed }) => ({
                          placed: placed.map((item, i) => (i === index ? { ...item, centre: null } : item)),
                        }))
                      }
                    >
                      Send home
                    </button>
                  )}
                  <RemoveButton
                    label={`Remove ${name}`}
                    onClick={() => update(({ placed }) => ({ placed: placed.filter((_, i) => i !== index) }))}
                  />
                </li>
              ))}
            </ul>
            {failed && (
              <p role="alert" className="text-sm text-route">
                The country outlines could not be loaded. Reload the page to try again.
              </p>
            )}
            {placed.length > 0 && (
              <button
                type="button"
                className="min-h-11 self-end text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                onClick={() => update(() => ({ placed: [] }))}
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
            onBasemapChange={(next) => update(() => ({ basemap: next }))}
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
