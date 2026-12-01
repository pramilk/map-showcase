import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import { PlaceSearch } from '../../../shared/gazetteer/PlaceSearch';
import type { LatLon } from '../../../shared/geo/LatLon';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import type { CountryShape } from '../../../shared/world/worldCountries110m';
import { antipodeOf, describeSide } from '../domain/antipode';
import {
  type AntipodeViewState,
  decodeAntipodeView,
  EMPTY_ANTIPODE,
  encodeAntipodeView,
} from '../domain/antipodeViewState';
import { landOf, renderOverlay } from '../domain/globeViews';
import { AntipodeGlobe } from './AntipodeGlobe';
import { AntipodeResult } from './AntipodeResult';
import { AntipodeWorldMap } from './AntipodeWorldMap';

/** Cities whose other sides make a good first look. The first is what the globes show before a place is chosen. */
const MADRID = { label: 'Madrid', point: { lat: 40.42, lon: -3.7 } };
const EXAMPLES = [
  MADRID,
  { label: 'Shanghai', point: { lat: 31.23, lon: 121.47 } },
  { label: 'New York', point: { lat: 40.71, lon: -74.01 } },
];

export function AntipodeWorkspace({ children }: { children: ReactNode }) {
  const { state, setState, ready } = useFragmentState<AntipodeViewState>(
    EMPTY_ANTIPODE,
    decodeAntipodeView,
    encodeAntipodeView,
  );
  const { from } = state;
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
  const land = useMemo(() => shapes && landOf(shapes), [shapes]);
  const overlay = useMemo(() => land && renderOverlay(land), [land]);
  const place = useCallback((point: LatLon) => setState({ from: point }), [setState]);

  const shownFrom = from ?? MADRID.point;
  const where = (side: typeof here) => (side ? (side.country ?? side.ocean) : '');
  const button = 'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint';

  return (
    <Workspace
      tall
      panel={
        <>
          <div data-started={from !== null}>{children}</div>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            <PlaceSearch onPlace={place} />
            {!from && (
              <div className="flex flex-col gap-2 rounded-xl bg-tint px-4 py-3 text-sm">
                <p className="text-muted">Or click a globe or the map, or start from a city:</p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLES.map(({ label, point }) => (
                    <button key={label} type="button" disabled={!ready} className={button} onClick={() => place(point)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {from && to && <AntipodeResult to={to} here={here} there={there} unit={unit} />}
            {failed && (
              <p role="alert" className="text-sm text-route">
                The country outlines could not be loaded. Reload the page to try again.
              </p>
            )}
            {from && (
              <button
                type="button"
                className="min-h-11 self-end text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                onClick={() => setState(EMPTY_ANTIPODE)}
              >
                Clear
              </button>
            )}
          </div>
        </>
      }
      map={
        <div className="flex flex-col gap-4 p-4 md:h-full md:overflow-y-auto md:pl-[24.5rem]">
          <div className="grid grid-cols-2 gap-3">
            <AntipodeGlobe
              point={shownFrom}
              land={land}
              markerClass="fill-route"
              title={from ? `Here: ${where(here)}` : MADRID.label}
              label="the globe of your side"
              onPick={place}
            />
            {/* Picking on the far globe moves its place there, so yours follows to the opposite side. */}
            <AntipodeGlobe
              point={antipodeOf(shownFrom)}
              land={land}
              markerClass="fill-priority"
              title={from ? `Other side: ${where(there)}` : 'Its antipode'}
              label="the globe of the other side"
              onPick={(point) => place(antipodeOf(point))}
            />
          </div>
          <AntipodeWorldMap overlay={overlay} from={from} to={to} onPick={place} />
        </div>
      }
    />
  );
}
