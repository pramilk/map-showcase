import type { FeatureCollection } from 'geojson';
import type {
  CircleLayerSpecification,
  FillLayerSpecification,
  LineLayerSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';
import type { LatLon } from '../geo/LatLon';
import type { BasemapId } from './basemaps';
import type { MapCamera } from './MapCamera';
import type { PopupContent } from './PopupContent';

/** Symbol layers may use `badge-<number>` images, which are drawn when first needed. */
export type OverlayLayer =
  | Omit<FillLayerSpecification, 'source'>
  | Omit<LineLayerSpecification, 'source'>
  | Omit<CircleLayerSpecification, 'source'>
  | Omit<SymbolLayerSpecification, 'source'>;

/** One GeoJSON source and the layers that draw it. */
export interface MapOverlay {
  id: string;
  data: FeatureCollection;
  layers: readonly OverlayLayer[];
  /** 'labels' draws the overlay under the basemap's names and symbols, over everything else; by default it is on top. */
  under?: 'labels';
  /**
   * Basemap features left out while the overlay is drawn, from every layer of a source layer: what the overlay shows
   * better itself, such as bus stops. Each layer keeps its own filter too.
   */
  basemapExclude?: { sourceLayer: string; property: string; values: readonly string[] };
  /**
   * A circle layer of the overlay drawn as a ring that keeps growing and fading, over and over, to show what it marks
   * is live: its radius goes from `from` to `to` pixels each `periodMs`, its opacity from `opacity` to none. Still for
   * a visitor who asks for less motion.
   */
  pulse?: { layer: string; from: number; to: number; opacity: number; periodMs: number };
}

/** A feature of the base map that is drawn at a point, and the style layer that draws it. */
export interface MapFeatureHit {
  layerId: string;
  /** The kind of data it is from (water, building, place...), as the map's tiles name it. */
  sourceLayer: string;
  /** Its name, where it has one. */
  name: string | null;
}

export type ScaleUnit = 'imperial' | 'metric';

/** What features need from a map. Overlays survive basemap changes. */
/** A popup to open at a point, on the side of it away from wayFrom where that is given, so a line between them stays in view. */
export type PopupRequest = PopupContent & { point: LatLon; awayFrom?: LatLon | undefined };

export interface MapSurface {
  /** An element among the map controls, for React to render a control into. */
  readonly controlSlot: HTMLElement;
  setBasemap(id: BasemapId): void;
  setScaleUnit(unit: ScaleUnit): void;
  /**
   * Shows a style written by the caller, in place of a named basemap. With `diff` (the default) only what has changed
   * is updated, so the view does not blink; without it the style is loaded afresh.
   */
  setStyleSpec(style: StyleSpecification, options?: { diff?: boolean }): void;
  /** The map's features drawn at a point, the top one first, one for each style layer that draws something there. */
  featuresAt(point: LatLon): MapFeatureHit[];
  setOverlay(overlay: MapOverlay): void;
  fitTo(points: readonly LatLon[], maxZoom?: number): void;
  /**
   * Keeps this many pixels at the bottom of the map clear, for a sheet that covers it: the view's middle, and what
   * `fitTo` and `showAll` bring into view, are then the part left uncovered.
   */
  setBottomInset(pixels: number): void;
  /** Moves the view to include every point, if any is off the map or behind the panel. */
  showAll(points: readonly LatLon[]): void;
  /** Moves the view. Does nothing if it already looks there. */
  setCamera(camera: MapCamera): void;
  /**
   * Reports where the pointer is while it is over a layer, or after a tap on it, and null when it leaves.
   * A feature with an integer `index` property is reported by it, the topmost first, with all of them under the
   * pointer in `all`. A click on the layer is not a click on the map, unless `passClicks`. Returns an unsubscribe
   * function.
   */
  onPointerOver(
    layerId: string,
    listener: (point: LatLon | null, index?: number, all?: number[]) => void,
    options?: { passClicks?: boolean },
  ): () => void;
  /**
   * Reports where a mouse pointer rests on the map, with the map's zoom, and null when it leaves, a button is held, or
   * it is over a layer that `onPointerOver` describes. Returns an unsubscribe function.
   */
  onPointerMove(listener: (point: LatLon | null, zoom: number) => void): () => void;
  /**
   * Reports the `index` property of the topmost clicked feature of these layers, and of every one there in `all`.
   * Returns an unsubscribe function.
   */
  onFeatureClick(layerIds: readonly string[], listener: (index: number, all: number[]) => void): () => void;
  /** Shows a popup at a place; null removes it. */
  setPopup(popup: PopupRequest | null): void;
  /**
   * A copy of what the map shows now, once its tiles have loaded, as a canvas at the map's own resolution. Wait for
   * the map to be still before asking: moving it while the picture is taken gives a smear.
   */
  capture(options?: {
    /** Draws the map at this many pixels for each CSS pixel for the picture, to make it sharper than the screen. */
    pixelRatio?: number;
  }): Promise<HTMLCanvasElement>;
  /** The area the map shows now, as a box that holds it. */
  bounds(): { north: number; south: number; east: number; west: number };
  /** Reports the view now and after every move. Returns an unsubscribe function. */
  onCamera(listener: (camera: MapCamera) => void): () => void;
  /**
   * Makes a layer's features draggable; each needs an integer `index` property. Returns an unsubscribe function.
   */
  onDrag(
    layerId: string,
    listener: (index: number, point: LatLon) => void,
    /** Called once, where a feature that has moved is let go. */
    onEnd?: (index: number, point: LatLon) => void,
  ): () => void;
  /** A click on a draggable feature is not reported. Returns an unsubscribe function. */
  onClick(listener: (point: LatLon) => void): () => void;
  /** Called when the basemap or its tiles fail to load. Returns an unsubscribe function. */
  onError(listener: () => void): () => void;
  destroy(): void;
}
