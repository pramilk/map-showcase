import type {
  AddLayerObject,
  FilterSpecification,
  GeoJSONSource,
  MapGeoJSONFeature,
  Map as MapLibreMap,
  MapMouseEvent,
  Popup,
  ScaleControl,
  StyleSpecification,
} from 'maplibre-gl';
import { wrapLongitude } from '../geo/angles';
import type { LatLon } from '../geo/LatLon';
import { BASEMAPS, type BasemapId } from './basemaps';
import { BODY_PIXEL_RATIO, drawBody } from './bodyIcons';
import { formatCamera } from './cameraParam';
import { dragFeature } from './dragFeature';
import type { MapCamera } from './MapCamera';
import type { MapFeatureHit, MapOverlay, MapSurface, PopupRequest, ScaleUnit } from './MapSurface';
import { drawTag, TAG_PIXEL_RATIO, tagOf } from './nameTag';
import { BADGE_PIXEL_RATIO, badgeLabel, drawBadge } from './numberBadge';
import { type PopupAnchor, popupAnchorAwayFrom } from './popupAnchor';
import { popupElement } from './popupElement';
import { drawStopSign, STOP_SIGN_ID, STOP_SIGN_PIXEL_RATIO } from './stopSign';
import { PEAK_LAYER_ID, peakLabel } from './terrainStyle';
import { drawVehicle, VEHICLE_PIXEL_RATIO } from './vehicleMarker';

export type PopupBox = Pick<Popup, 'setLngLat' | 'setDOMContent' | 'addTo' | 'remove' | 'options'>;

export type MapEngine = Pick<
  MapLibreMap,
  | 'on'
  | 'off'
  | 'setStyle'
  | 'addSource'
  | 'getSource'
  | 'addLayer'
  | 'fitBounds'
  | 'getPadding'
  | 'setPadding'
  | 'remove'
  | 'jumpTo'
  | 'getCenter'
  | 'getBounds'
  | 'loaded'
  | 'once'
  | 'triggerRepaint'
  | 'getZoom'
  | 'getBearing'
  | 'getPitch'
  | 'getCanvas'
  | 'project'
  | 'unproject'
  | 'getLayer'
  | 'getStyle'
  | 'queryRenderedFeatures'
  | 'addImage'
  | 'hasImage'
  | 'setMissingStyleImageResolver'
  | 'setLayoutProperty'
  | 'setPaintProperty'
  | 'setFilter'
  | 'getPixelRatio'
  | 'setPixelRatio'
>;

const FIT_PADDING_PX = 60;
/** The pointer must rest this long before a popup opens; while it moves there is none in the way. */
export const POPUP_DELAY_MS = 200;
const FIT_MAX_ZOOM = 12;
/** A click is a little blurred: a line a few pixels away is what was meant. */
const FEATURE_REACH_PX = 4;

export class MapLibreSurface implements MapSurface {
  readonly controlSlot: HTMLElement;
  readonly #map: MapEngine;
  readonly #scale: Pick<ScaleControl, 'setUnit'>;
  readonly #popup: PopupBox;
  readonly #overlays = new Map<string, MapOverlay>();
  readonly #draggable = new Set<string>();
  /** Layers a tap describes, so it must not also add a point. */
  readonly #hoverable = new Set<string>();
  /** Hovered layers whose features a click goes through, to the map under them. */
  readonly #passClicks = new Set<string>();
  #basemap: BasemapId;
  #styleReady = false;
  #popupTimer: ReturnType<typeof setTimeout> | undefined;
  #popupOpen = false;
  /** Where the open popup points. */
  #popupAt: LatLon | null = null;
  /** What the popup will say when it opens: the latest asked for. */
  #nextPopup: PopupRequest | null = null;
  #unit: ScaleUnit;

  constructor(
    map: MapEngine,
    basemap: BasemapId,
    scale: Pick<ScaleControl, 'setUnit'>,
    controlSlot: HTMLElement,
    popup: PopupBox,
    unit: ScaleUnit = 'imperial',
  ) {
    this.#popup = popup;
    this.controlSlot = controlSlot;
    this.#map = map;
    this.#scale = scale;
    this.#basemap = basemap;
    this.#unit = unit;
    map.on('style.load', this.#handleStyleLoad);
    map.setMissingStyleImageResolver(this.#addBadge);
  }

  setBasemap(id: BasemapId): void {
    if (id === this.#basemap) return;
    this.#basemap = id;
    this.#styleReady = false;
    this.#map.setStyle(BASEMAPS[id].style(), { diff: false, validate: false });
  }

  setStyleSpec(style: StyleSpecification, { diff = true }: { diff?: boolean } = {}): void {
    if (!diff) this.#styleReady = false;
    this.#map.setStyle(style, { diff, validate: false });
    // A style that is only changed in place does not announce itself again, and has dropped any overlay's layers.
    if (diff && this.#styleReady) for (const overlay of this.#overlays.values()) this.#draw(overlay);
  }

  featuresAt(point: LatLon): MapFeatureHit[] {
    const { x, y } = this.#map.project([point.lon, point.lat]);
    const found = this.#map.queryRenderedFeatures([
      [x - FEATURE_REACH_PX, y - FEATURE_REACH_PX],
      [x + FEATURE_REACH_PX, y + FEATURE_REACH_PX],
    ]);
    const seen = new Set<string>();
    const hits: MapFeatureHit[] = [];
    for (const feature of found) {
      const layerId = feature.layer.id;
      if (seen.has(layerId)) continue;
      seen.add(layerId);
      const properties = feature.properties ?? {};
      const name = properties['name:latin'] ?? properties['name_en'] ?? properties['name'];
      hits.push({
        layerId,
        sourceLayer: feature.sourceLayer ?? '',
        name: typeof name === 'string' && name !== '' ? name : null,
      });
    }
    return hits;
  }

  setScaleUnit(unit: ScaleUnit): void {
    this.#scale.setUnit(unit);
    this.#unit = unit;
    this.#labelHeights();
  }

  /** Heights written on the map, such as a summit's, follow the distance unit. */
  #labelHeights(): void {
    if (this.#map.getLayer(PEAK_LAYER_ID))
      this.#map.setLayoutProperty(PEAK_LAYER_ID, 'text-field', peakLabel(this.#unit));
  }

  setOverlay(overlay: MapOverlay): void {
    this.#overlays.set(overlay.id, overlay);
    if (this.#styleReady) this.#draw(overlay);
    this.#pulseIfWanted();
  }

  /** The frame that moves the pulsing rings on, while any overlay with features has one. */
  #pulseFrame = 0;

  #pulseIfWanted(): void {
    const pulsing = [...this.#overlays.values()].some((overlay) => overlay.pulse && overlay.data.features.length > 0);
    if (!pulsing) {
      cancelAnimationFrame(this.#pulseFrame);
      this.#pulseFrame = 0;
      return;
    }
    if (this.#pulseFrame || typeof requestAnimationFrame === 'undefined') return;
    // Less motion: the ring stays as the layer draws it.
    if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const step = (time: number) => {
      this.#pulseFrame = 0;
      for (const { pulse, data } of this.#overlays.values()) {
        if (!pulse || data.features.length === 0 || !this.#map.getLayer(pulse.layer)) continue;
        const t = (time % pulse.periodMs) / pulse.periodMs;
        // Eased, so the ring leaps out and then settles as it fades.
        const out = 1 - (1 - t) ** 2;
        this.#map.setPaintProperty(pulse.layer, 'circle-radius', pulse.from + (pulse.to - pulse.from) * out);
        this.#map.setPaintProperty(pulse.layer, 'circle-opacity', pulse.opacity * (1 - t));
      }
      this.#pulseFrame = requestAnimationFrame(step);
    };
    this.#pulseFrame = requestAnimationFrame(step);
  }

  setBottomInset(pixels: number): void {
    const padding = this.#map.getPadding();
    const bottom = Math.max(0, Math.round(pixels));
    if (padding.bottom !== bottom) this.#map.setPadding({ ...padding, bottom });
  }

  fitTo(points: readonly LatLon[], maxZoom = FIT_MAX_ZOOM): void {
    if (points.length === 0) return;
    const lons = points.map((point) => point.lon);
    const lats = points.map((point) => point.lat);
    this.#map.fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { padding: FIT_PADDING_PX, maxZoom, animate: false },
    );
  }

  showAll(points: readonly LatLon[]): void {
    const { left = 0, right = 0, top = 0, bottom = 0 } = this.#map.getPadding();
    const { clientWidth, clientHeight } = this.#map.getCanvas();
    const off = points.some(({ lat, lon }) => {
      const { x, y } = this.#map.project([lon, lat]);
      return x < left || x > clientWidth - right || y < top || y > clientHeight - bottom;
    });
    if (off) this.fitTo(points);
  }

  onPointerOver(
    layerId: string,
    listener: (point: LatLon | null, index?: number, all?: number[]) => void,
    options: { passClicks?: boolean } = {},
  ): () => void {
    // Nothing is described while a button is held: that is dragging the map or a point.
    const over = ({ lngLat, originalEvent, features }: MapMouseEvent & { features?: MapGeoJSONFeature[] }) => {
      if (originalEvent?.buttons) return listener(null);
      const point = { lat: lngLat.lat, lon: wrapLongitude(lngLat.lng) };
      const all = indexesOf(features ?? []);
      if (all.length > 0) listener(point, all[0], all);
      else listener(point);
    };
    const out = () => listener(null);
    this.#hoverable.add(layerId);
    if (options.passClicks) this.#passClicks.add(layerId);
    this.#map.on('mousemove', layerId, over);
    this.#map.on('click', layerId, over);
    this.#map.on('mouseleave', layerId, out);
    return () => {
      this.#hoverable.delete(layerId);
      this.#passClicks.delete(layerId);
      this.#map.off('mousemove', layerId, over);
      this.#map.off('click', layerId, over);
      this.#map.off('mouseleave', layerId, out);
    };
  }

  onPointerMove(listener: (point: LatLon | null, zoom: number) => void): () => void {
    const move = ({ lngLat, point, originalEvent }: MapMouseEvent) => {
      const zoom = this.#map.getZoom();
      const layers = [...this.#hoverable].filter((id) => this.#map.getLayer(id));
      const overDescribed = layers.length > 0 && this.#map.queryRenderedFeatures(point, { layers }).length > 0;
      if (originalEvent?.buttons || overDescribed) return listener(null, zoom);
      listener({ lat: lngLat.lat, lon: wrapLongitude(lngLat.lng) }, zoom);
    };
    const out = () => listener(null, this.#map.getZoom());
    this.#map.on('mousemove', move);
    this.#map.on('mouseout', out);
    return () => {
      this.#map.off('mousemove', move);
      this.#map.off('mouseout', out);
    };
  }

  onFeatureClick(layerIds: readonly string[], listener: (index: number, all: number[]) => void): () => void {
    const handle = ({ point }: MapMouseEvent) => {
      const layers = layerIds.filter((id) => this.#map.getLayer(id));
      if (layers.length === 0) return;
      const all = indexesOf(this.#map.queryRenderedFeatures(point, { layers }));
      if (all[0] !== undefined) listener(all[0], all);
    };
    this.#map.on('click', handle);
    return () => this.#map.off('click', handle);
  }

  /** Where a popup hangs from its point: away from wayFrom where there is one; else as MapLibre fits it. */
  #anchorFor(point: LatLon, awayFrom: LatLon | undefined): PopupAnchor | undefined {
    if (!awayFrom) return undefined;
    return popupAnchorAwayFrom(
      this.#map.project([point.lon, point.lat]),
      this.#map.project([awayFrom.lon, awayFrom.lat]),
    );
  }

  setPopup(popup: PopupRequest | null): void {
    this.#nextPopup = popup;
    if (!popup) {
      clearTimeout(this.#popupTimer);
      this.#popupTimer = undefined;
      this.#popup.remove();
      this.#popupOpen = false;
      this.#popupAt = null;
      return;
    }
    const show = () => {
      this.#popupTimer = undefined;
      const latest = this.#nextPopup;
      if (!latest) return;
      const anchor = this.#anchorFor(latest.point, latest.awayFrom);
      if (anchor) this.#popup.options.anchor = anchor;
      else delete this.#popup.options.anchor;
      this.#popup
        .setLngLat([latest.point.lon, latest.point.lat])
        .setDOMContent(popupElement(latest))
        .addTo(this.#map as MapLibreMap);
      this.#popupOpen = true;
      this.#popupAt = latest.point;
    };
    // New words for the same place, such as an answer that has just come, change the open popup where it is.
    const at = this.#popupAt;
    if (this.#popupOpen && at && at.lat === popup.point.lat && at.lon === popup.point.lon) {
      show();
      return;
    }
    // While the pointer moves there is no popup; it opens once the pointer has rested, with what is under it then.
    if (this.#popupOpen) {
      this.#popup.remove();
      this.#popupOpen = false;
      this.#popupAt = null;
    }
    clearTimeout(this.#popupTimer);
    this.#popupTimer = setTimeout(show, POPUP_DELAY_MS);
  }

  setCamera(camera: MapCamera): void {
    if (formatCamera(camera) === formatCamera(this.#camera())) return;
    const { lon, lat, zoom, bearing, pitch } = camera;
    this.#map.jumpTo({ center: [lon, lat], zoom, bearing, pitch });
  }

  async capture({ pixelRatio }: { pixelRatio?: number } = {}): Promise<HTMLCanvasElement> {
    const map = this.#map;
    const before = map.getPixelRatio();
    if (!pixelRatio || pixelRatio === before) return this.#take();
    // Drawn again, finer, for the picture: the tiles are vector shapes, so lines and names come out sharp, not
    // enlarged. The map is put back as it was afterwards.
    map.setPixelRatio(pixelRatio);
    try {
      return await this.#take(true);
    } finally {
      map.setPixelRatio(before);
    }
  }

  #take(redrawn = false): Promise<HTMLCanvasElement> {
    const map = this.#map;
    return new Promise((resolve, reject) => {
      const take = () => {
        // The picture can only be had while a frame is being drawn: a moment later the drawing buffer is empty.
        map.once('render', () => {
          try {
            const source = map.getCanvas();
            const copy = document.createElement('canvas');
            copy.width = source.width;
            copy.height = source.height;
            const context = copy.getContext('2d');
            if (!context) throw new Error('A picture of the map could not be made.');
            context.drawImage(source, 0, 0);
            resolve(copy);
          } catch (error) {
            reject(error);
          }
        });
        map.triggerRepaint();
      };
      // After a change of pixel ratio the tiles are drawn again; the picture waits for them all.
      if (map.loaded() && !redrawn) take();
      else map.once('idle', take);
    });
  }

  bounds(): { north: number; south: number; east: number; west: number } {
    const box = this.#map.getBounds();
    return { north: box.getNorth(), south: box.getSouth(), east: box.getEast(), west: box.getWest() };
  }

  onCamera(listener: (camera: MapCamera) => void): () => void {
    const handle = () => listener(this.#camera());
    this.#map.on('moveend', handle);
    handle();
    return () => this.#map.off('moveend', handle);
  }

  onDrag(
    layerId: string,
    listener: (index: number, point: LatLon) => void,
    onEnd?: (index: number, point: LatLon) => void,
  ): () => void {
    this.#draggable.add(layerId);
    const detach = dragFeature(this.#map, layerId, listener, onEnd);
    return () => {
      this.#draggable.delete(layerId);
      detach();
    };
  }

  onClick(listener: (point: LatLon) => void): () => void {
    const handle = (event: MapMouseEvent) => {
      const layers = [...this.#draggable, ...this.#hoverable].filter(
        (id) => !this.#passClicks.has(id) && this.#map.getLayer(id),
      );
      // Pressing a draggable feature is the start of a drag, not a click on the map.
      if (layers.length > 0 && this.#map.queryRenderedFeatures(event.point, { layers }).length > 0) return;
      listener({ lat: event.lngLat.lat, lon: wrapLongitude(event.lngLat.lng) });
    };
    this.#map.on('click', handle);
    return () => this.#map.off('click', handle);
  }

  onError(listener: () => void): () => void {
    const handle = () => listener();
    this.#map.on('error', handle);
    return () => this.#map.off('error', handle);
  }

  destroy(): void {
    clearTimeout(this.#popupTimer);
    cancelAnimationFrame(this.#pulseFrame);
    this.#pulseFrame = 0;
    this.#overlays.clear();
    this.#map.remove();
  }

  // A new style drops every source and layer, so overlays are drawn again each time one loads.
  readonly #handleStyleLoad = (): void => {
    this.#styleReady = true;
    this.#labelHeights();
    for (const overlay of this.#overlays.values()) this.#draw(overlay);
  };

  readonly #addBadge = (id: string): void => {
    if (this.#map.hasImage(id)) return;
    if (id === STOP_SIGN_ID) {
      const sign = drawStopSign();
      if (sign) this.#map.addImage(id, sign, { pixelRatio: STOP_SIGN_PIXEL_RATIO });
      return;
    }
    const vehicle = drawVehicle(id);
    if (vehicle) {
      this.#map.addImage(id, vehicle, { pixelRatio: VEHICLE_PIXEL_RATIO });
      return;
    }
    // The sun and the moon are drawn the same way, as they are asked for.
    const body = drawBody(id);
    if (body) {
      this.#map.addImage(id, body, { pixelRatio: BODY_PIXEL_RATIO });
      return;
    }
    const tag = tagOf(id);
    if (tag) {
      const image = drawTag(tag);
      if (image) this.#map.addImage(id, image, { pixelRatio: TAG_PIXEL_RATIO });
      return;
    }
    const label = badgeLabel(id);
    if (label === null) return;
    const image = drawBadge(label);
    if (image) this.#map.addImage(id, image, { pixelRatio: BADGE_PIXEL_RATIO });
  };

  #camera(): MapCamera {
    const { lng, lat } = this.#map.getCenter();
    return {
      lat,
      lon: wrapLongitude(lng),
      zoom: this.#map.getZoom(),
      bearing: this.#map.getBearing(),
      pitch: this.#map.getPitch(),
    };
  }

  #draw(overlay: MapOverlay): void {
    const source = this.#map.getSource<GeoJSONSource>(overlay.id);
    if (source) {
      source.setData(overlay.data);
      return;
    }
    this.#map.addSource(overlay.id, { type: 'geojson', data: overlay.data });
    const basemap = overlay.under ? (this.#map.getStyle()?.layers ?? []) : [];
    const before = overlay.under === 'labels' ? basemap.find((layer) => layer.type === 'symbol')?.id : undefined;
    const add = (layer: AddLayerObject) => (before ? this.#map.addLayer(layer, before) : this.#map.addLayer(layer));
    // Basemap layers the overlay stands in for, such as its own bus stops, are narrowed or hidden.
    const exclude = overlay.basemapExclude;
    if (exclude) {
      const unwanted: FilterSpecification = ['!', ['in', ['get', exclude.property], ['literal', [...exclude.values]]]];
      for (const layer of this.#map.getStyle()?.layers ?? []) {
        if (!('source-layer' in layer) || layer['source-layer'] !== exclude.sourceLayer) continue;
        this.#map.setFilter(
          layer.id,
          (layer.filter ? ['all', layer.filter, unwanted] : unwanted) as FilterSpecification,
        );
      }
    }
    for (const layer of overlay.layers) add({ ...layer, source: overlay.id });
  }
}

/** The `index` of each feature, topmost first, each once. */
function indexesOf(features: readonly { properties: Record<string, unknown> | null }[]): number[] {
  const found: number[] = [];
  for (const feature of features) {
    const index = feature.properties?.['index'];
    if (typeof index === 'number' && !found.includes(index)) found.push(index);
  }
  return found;
}
