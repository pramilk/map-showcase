import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent, Popup, ScaleControl } from 'maplibre-gl';
import { wrapLongitude } from '../geo/angles';
import type { LatLon } from '../geo/LatLon';
import { BASEMAPS, type BasemapId } from './basemaps';
import { formatCamera } from './cameraParam';
import { dragFeature } from './dragFeature';
import type { MapCamera } from './MapCamera';
import type { MapOverlay, MapSurface, ScaleUnit } from './MapSurface';
import { BADGE_PIXEL_RATIO, badgeNumber, drawBadge } from './numberBadge';

export type PopupBox = Pick<Popup, 'setLngLat' | 'setDOMContent' | 'addTo' | 'remove'>;

export type MapEngine = Pick<
  MapLibreMap,
  | 'on'
  | 'off'
  | 'setStyle'
  | 'addSource'
  | 'getSource'
  | 'addLayer'
  | 'fitBounds'
  | 'remove'
  | 'jumpTo'
  | 'getCenter'
  | 'getZoom'
  | 'getBearing'
  | 'getPitch'
  | 'getCanvas'
  | 'project'
  | 'unproject'
  | 'getLayer'
  | 'queryRenderedFeatures'
  | 'addImage'
  | 'hasImage'
  | 'setMissingStyleImageResolver'
>;

const FIT_PADDING_PX = 60;
const FIT_MAX_ZOOM = 12;

export class MapLibreSurface implements MapSurface {
  readonly controlSlot: HTMLElement;
  readonly #map: MapEngine;
  readonly #scale: Pick<ScaleControl, 'setUnit'>;
  readonly #popup: PopupBox;
  readonly #overlays = new Map<string, MapOverlay>();
  readonly #draggable = new Set<string>();
  /** Layers a tap describes, so it must not also add a point. */
  readonly #hoverable = new Set<string>();
  #basemap: BasemapId;
  #styleReady = false;

  constructor(
    map: MapEngine,
    basemap: BasemapId,
    scale: Pick<ScaleControl, 'setUnit'>,
    controlSlot: HTMLElement,
    popup: PopupBox,
  ) {
    this.#popup = popup;
    this.controlSlot = controlSlot;
    this.#map = map;
    this.#scale = scale;
    this.#basemap = basemap;
    map.on('style.load', this.#handleStyleLoad);
    map.setMissingStyleImageResolver(this.#addBadge);
  }

  setBasemap(id: BasemapId): void {
    if (id === this.#basemap) return;
    this.#basemap = id;
    this.#styleReady = false;
    this.#map.setStyle(BASEMAPS[id].style(), { diff: false });
  }

  setScaleUnit(unit: ScaleUnit): void {
    this.#scale.setUnit(unit);
  }

  setOverlay(overlay: MapOverlay): void {
    this.#overlays.set(overlay.id, overlay);
    if (this.#styleReady) this.#draw(overlay);
  }

  fitTo(points: readonly LatLon[]): void {
    if (points.length === 0) return;
    const lons = points.map((point) => point.lon);
    const lats = points.map((point) => point.lat);
    this.#map.fitBounds(
      [
        [Math.min(...lons), Math.min(...lats)],
        [Math.max(...lons), Math.max(...lats)],
      ],
      { padding: FIT_PADDING_PX, maxZoom: FIT_MAX_ZOOM, animate: false },
    );
  }

  onPointerOver(layerId: string, listener: (point: LatLon | null) => void): () => void {
    const over = ({ lngLat }: MapMouseEvent) => listener({ lat: lngLat.lat, lon: wrapLongitude(lngLat.lng) });
    const out = () => listener(null);
    this.#hoverable.add(layerId);
    this.#map.on('mousemove', layerId, over);
    this.#map.on('click', layerId, over);
    this.#map.on('mouseleave', layerId, out);
    return () => {
      this.#hoverable.delete(layerId);
      this.#map.off('mousemove', layerId, over);
      this.#map.off('click', layerId, over);
      this.#map.off('mouseleave', layerId, out);
    };
  }

  setPopup(popup: { point: LatLon; lines: readonly string[] } | null): void {
    if (!popup) {
      this.#popup.remove();
      return;
    }
    // Built as elements, so no text is ever read as HTML.
    const content = document.createElement('div');
    for (const line of popup.lines) content.appendChild(document.createElement('p')).textContent = line;
    this.#popup
      .setLngLat([popup.point.lon, popup.point.lat])
      .setDOMContent(content)
      .addTo(this.#map as MapLibreMap);
  }

  setCamera(camera: MapCamera): void {
    if (formatCamera(camera) === formatCamera(this.#camera())) return;
    const { lon, lat, zoom, bearing, pitch } = camera;
    this.#map.jumpTo({ center: [lon, lat], zoom, bearing, pitch });
  }

  onCamera(listener: (camera: MapCamera) => void): () => void {
    const handle = () => listener(this.#camera());
    this.#map.on('moveend', handle);
    handle();
    return () => this.#map.off('moveend', handle);
  }

  onDrag(layerId: string, listener: (index: number, point: LatLon) => void): () => void {
    this.#draggable.add(layerId);
    const detach = dragFeature(this.#map, layerId, listener);
    return () => {
      this.#draggable.delete(layerId);
      detach();
    };
  }

  onClick(listener: (point: LatLon) => void): () => void {
    const handle = (event: MapMouseEvent) => {
      const layers = [...this.#draggable, ...this.#hoverable].filter((id) => this.#map.getLayer(id));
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
    this.#overlays.clear();
    this.#map.remove();
  }

  // A new style drops every source and layer, so overlays are drawn again each time one loads.
  readonly #handleStyleLoad = (): void => {
    this.#styleReady = true;
    for (const overlay of this.#overlays.values()) this.#draw(overlay);
  };

  readonly #addBadge = (id: string): void => {
    const value = badgeNumber(id);
    if (value === null || this.#map.hasImage(id)) return;
    const image = drawBadge(value);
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
    for (const layer of overlay.layers) this.#map.addLayer({ ...layer, source: overlay.id });
  }
}
