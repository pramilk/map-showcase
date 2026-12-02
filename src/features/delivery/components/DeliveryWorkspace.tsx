import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { MapProgress } from '../../../shared/components/MapProgress';
import { Workspace } from '../../../shared/components/Workspace';
import type { LatLon } from '../../../shared/geo/LatLon';
import { useAllowedLocation } from '../../../shared/geo/useAllowedLocation';
import type { Geocoder } from '../../../shared/geocode/Geocoder';
import type { SuggestHint } from '../../../shared/geocode/geocodeApi';
import type { Reverser } from '../../../shared/geocode/Reverser';
import type { Suggester } from '../../../shared/geocode/Suggester';
import { siteReverser } from '../../../shared/geocode/siteReverser';
import { siteGeocoder, siteSuggester } from '../../../shared/geocode/siteServices';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { ROUTE_HANDLE_LAYER_ID, ROUTE_HOVER_LAYER_ID } from '../../../shared/map/routeOverlay';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { BrowserPlaceRepository } from '../../../shared/places/BrowserPlaceRepository';
import type { PlaceRepository } from '../../../shared/places/PlaceRepository';
import { useSavedPlaces } from '../../../shared/places/useSavedPlaces';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { DeliveryDraft } from '../domain/DeliveryDraft';
import {
  type DeliveryViewState,
  decodeDeliveryView,
  EMPTY_VIEW,
  encodeDeliveryView,
} from '../domain/deliveryViewState';
import { exampleDraft } from '../domain/exampleDraft';
import { hasOptions } from '../domain/Stop';
import { stopLabels, stopName } from '../domain/stopText';
import { type Planning, useDeliveryPlan } from '../hooks/useDeliveryPlan';
import { browserDeliveryRouter } from '../services/browserDeliveryRouter';
import type { DeliveryRouter } from '../services/DeliveryClient';
import { RunNames } from '../services/RunNames';
import { deliveryOverlay, legPopup } from './deliveryMap';
import { PasteStops } from './PasteStops';
import { PlanSummary } from './PlanSummary';
import { RunSettings } from './RunSettings';
import { SavedPlaces } from './SavedPlaces';
import { SharePlan } from './SharePlan';
import { StopList } from './StopList';

const browserPlaces = new BrowserPlaceRepository();
const runNames = new RunNames();

const PHASES = {
  roads: 'Timing the roads from each place',
  order: 'Finding the best order',
  drawing: 'Drawing the route',
};

const progressLabel = ({ phase, done, total }: Planning) =>
  phase === 'order' ? PHASES[phase] : `${PHASES[phase]}, ${Math.min(done + 1, total)} of ${total}`;

const allPoints = ({ start, stops }: DeliveryDraft): LatLon[] => [
  ...(start ? [start] : []),
  ...stops.map((stop) => stop.point),
];

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
  router?: DeliveryRouter;
  places?: PlaceRepository;
  geocoder?: Geocoder;
  suggester?: Suggester | undefined;
  /** Finds the address of a pin that was dropped or moved. */
  reverser?: Reverser | undefined;
}

export function DeliveryWorkspace(props: Props) {
  const { children, router = browserDeliveryRouter, places = browserPlaces, geocoder = siteGeocoder } = props;
  const { suggester = siteSuggester, reverser = siteReverser } = props;
  const saved = useSavedPlaces(places);
  const { state, setState, ready } = useFragmentState<DeliveryViewState>(
    EMPTY_VIEW,
    decodeDeliveryView,
    encodeDeliveryView,
  );
  const { draft, basemap, camera } = state;
  const allowedLocation = useAllowedLocation();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const getHint = useCallback(
    (): SuggestHint => ({
      ...(surface ? { view: surface.bounds() } : {}),
      ...(allowedLocation ? { location: allowedLocation } : {}),
    }),
    [surface, allowedLocation],
  );
  const unit = useDistanceUnit();
  // Once asked for, the plan follows every change, until cancelled.
  const [live, setLive] = useState(false);
  const job = draft.job();
  const { plan, costs, planning, problem } = useDeliveryPlan(
    job,
    live,
    router,
    useCallback(() => setLive(false), []),
  );

  const keepCamera = useRef(false);
  /** The places of the route last brought into view. */
  const shown = useRef('');
  /**
   * The places the visitor made by clicking or dragging a pin. The map is never moved to show those: they are looking
   * at them, and on a phone, where part of any route is off the map or behind the panel, moving the map in the middle
   * of a drag takes the pin out from under the finger.
   */
  const touched = useRef(new Set<string>());
  const touch = useCallback((made: DeliveryDraft) => {
    const set = touched.current;
    set.add(JSON.stringify(allPoints(made)));
    // Only the latest are of use: a plan arrives for a place a moment after it was made.
    if (set.size > 300) set.delete(set.values().next().value as string);
  }, []);

  // Names are not in the address: put back the ones this browser remembers, then remember them as they change.
  const restored = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (!restored.current) {
      restored.current = true;
      const names = runNames.read();
      setState((current) => ({ ...current, draft: current.draft.withNames(names) }));
      return;
    }
    runNames.write(draft);
  }, [ready, draft, setState]);

  // A link to a run shows its plan straight away.
  useEffect(() => {
    if (!ready) return;
    const linked = decodeDeliveryView(window.location.hash);
    // A link with a camera is shown as it was shared, even if part of the route is off the map.
    keepCamera.current = linked.camera !== null;
    if (linked.draft.job()) setLive(true);
  }, [ready]);

  const update = useCallback(
    (change: (current: DeliveryViewState) => Partial<DeliveryViewState>) =>
      setState((current) => ({ ...current, ...change(current) })),
    [setState],
  );
  const setDraft = (next: DeliveryDraft) => update(() => ({ draft: next }));

  /**
   * Writes the address of a place that was dropped or moved as its name. The pin is found again by its position, so a
   * pin that was moved on, removed or reordered meanwhile is not given the wrong address.
   */
  const nameAddressAt = useCallback(
    async (point: LatLon) => {
      const address = await reverser.addressAt(point);
      if (!address) return;
      const here = (other: LatLon) => other.lat === point.lat && other.lon === point.lon;
      update((current) => {
        const { draft: now } = current;
        if (now.start && here(now.start)) return { draft: now.withStartName(address) };
        const index = now.stops.findIndex((stop) => here(stop.point));
        return index < 0 ? {} : { draft: now.updateStops([index], { name: address }) };
      });
    },
    [reverser, update],
  );

  useMapInteraction(surface, {
    camera,
    points: allPoints(draft),
    dragLayerId: ROUTE_HANDLE_LAYER_ID,
    onCamera: useCallback((next) => update(() => ({ camera: next })), [update]),
    onClick: useCallback(
      (point) => {
        update((current) => {
          const next = current.draft.add(point);
          touch(next);
          return { draft: next };
        });
        void nameAddressAt(point);
      },
      [update, nameAddressAt, touch],
    ),
    onDragEnd: useCallback((_pin: number, point: LatLon) => void nameAddressAt(point), [nameAddressAt]),
    onDrag: useCallback(
      (pin, point) =>
        update((current) => {
          // The start, when there is one, is the first pin.
          const index = current.draft.start ? pin - 1 : pin;
          const next = index < 0 ? current.draft.withStart(point) : current.draft.updateStops([index], { point });
          touch(next);
          return { draft: next };
        }),
      [update, touch],
    ),
  });

  useEffect(() => {
    surface?.setOverlay(deliveryOverlay(draft, plan));
  }, [surface, draft, plan]);

  // A route for new places is brought wholly into view, if any of it is off the map.
  useEffect(() => {
    if (!surface || !plan) return;
    const places = JSON.stringify(allPoints(draft));
    if (places === shown.current) return;
    shown.current = places;
    if (touched.current.has(places)) return;
    if (keepCamera.current) keepCamera.current = false;
    else surface.showAll([...allPoints(draft), ...plan.legs.flatMap((leg) => leg.line)]);
  }, [surface, plan, draft]);

  useEffect(() => {
    if (!plan) return;
    const stop = surface?.onPointerOver(ROUTE_HOVER_LAYER_ID, (point) =>
      surface.setPopup(point && legPopup(draft, plan, point, unit)),
    );
    return () => {
      stop?.();
      surface?.setPopup(null);
    };
  }, [surface, draft, plan, unit]);

  /** Puts places into the run, and brings them into view when there are several. */
  const addPlaces = (
    added: readonly { point: LatLon; name?: string | undefined; priority?: boolean | undefined }[],
  ) => {
    const next = added.reduce((current, place) => current.add(place.point, place.name, place.priority), draft);
    setDraft(next);
    if (added.length > 1) surface?.fitTo(allPoints(next));
  };
  const runPlaces = [
    ...(draft.start ? [{ point: draft.start, name: draft.startName ?? stopName({ point: draft.start }) }] : []),
    ...draft.stops.map((stop) => ({ point: stop.point, name: stopName(stop), priority: stop.priority })),
  ];

  const showExample = () => {
    const example = exampleDraft();
    update(() => ({ draft: example }));
    surface?.fitTo(allPoints(example));
    setLive(true);
  };

  const labels = stopLabels(draft.stops, plan);
  const priorities = new Set(draft.stops.flatMap((stop, index) => (stop.priority ? [index] : [])));
  const nameOf = (index: number) => {
    const stop = draft.stops[index];
    return stop ? (stop.name ?? `Stop ${labels[index] === '!' ? stopName(stop) : labels[index]}`) : 'A stop';
  };

  return (
    <Workspace
      progress={
        planning && (
          <MapProgress
            label={progressLabel(planning)}
            seconds={planning.seconds}
            done={planning.done}
            total={planning.total}
            onCancel={() => setLive(false)}
          />
        )
      }
      panel={
        <>
          {/* The three steps are for starting; once under way they give their room to the run. */}
          <div data-started={allPoints(draft).length > 0}>{children}</div>
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            {!live && job && (
              <button
                type="button"
                className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-on-accent"
                onClick={() => setLive(true)}
              >
                {draft.settings.keepOrder ? 'Time my order' : 'Find the best order'}
              </button>
            )}
            {problem && (
              <p role="alert" className="text-sm text-route">
                {problem}
              </p>
            )}
            {plan && (
              <PlanSummary
                plan={plan}
                settings={draft.settings}
                unit={unit}
                nameOf={nameOf}
                priorities={priorities}
                costs={costs}
                action={!planning && <SharePlan draft={draft} plan={plan} />}
              />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <PasteStops
              disabled={!ready || draft.isFull}
              onAdd={addPlaces}
              geocoder={geocoder}
              suggester={suggester}
              getHint={getHint}
              // The first place is where the run starts, so the box and button say so until there is one.
              action={draft.start ? 'Add' : 'Set start'}
              placeholder={
                draft.start
                  ? 'Add a stop: street address, city, state\nor latitude, longitude'
                  : 'Start address, city, state\nor latitude, longitude'
              }
              saved={saved.places}
            >
              <SavedPlaces
                current={runPlaces}
                saved={saved.places}
                problem={saved.problem}
                geocoder={geocoder}
                suggester={suggester}
                getHint={getHint}
                onSave={saved.save}
                onRemove={saved.remove}
                onClear={saved.clear}
                onAdd={addPlaces}
              />
            </PasteStops>
            {saved.problem && <p className="text-xs text-route">{saved.problem}</p>}
            <StopList
              draft={draft}
              plan={plan}
              onChange={setDraft}
              onExample={showExample}
              saved={saved.places}
              onSave={saved.save}
              onForget={saved.remove}
            />
            {draft.isFull && <p className="text-sm">The limit is {DeliveryDraft.MAX_STOPS} stops.</p>}
          </div>
          <RunSettings settings={draft.settings} onChange={(change) => setDraft(draft.withSettings(change))} />
          {allPoints(draft).length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
              {draft.stops.some(hasOptions) && (
                <button
                  type="button"
                  className="min-h-10 cursor-pointer rounded-lg border border-line px-3 text-sm font-medium hover:bg-tint"
                  onClick={() => setDraft(draft.clearOptions())}
                >
                  Clear options on all stops
                </button>
              )}
              <button
                type="button"
                className="ml-auto flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-route/40 px-3 text-sm font-medium text-route hover:bg-route/10"
                onClick={() => {
                  setLive(false);
                  setDraft(new DeliveryDraft(null, [], draft.settings));
                }}
              >
                <svg
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6" />
                </svg>
                Clear all stops
              </button>
            </div>
          )}
        </>
      }
      map={
        ready && (
          <MapCanvas
            basemap={basemap}
            onBasemapChange={(next) => update(() => ({ basemap: next }))}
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
