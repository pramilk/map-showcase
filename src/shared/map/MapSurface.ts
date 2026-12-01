import type { FeatureCollection } from 'geojson';
import type { CircleLayerSpecification, LineLayerSpecification } from 'maplibre-gl';
import type { LatLon } from '../geo/LatLon';
import type { BasemapId } from './basemaps';

export type OverlayLayer = Omit<LineLayerSpecification, 'source'> | Omit<CircleLayerSpecification, 'source'>;

/** One GeoJSON source and the layers that draw it. */
export interface MapOverlay {
  id: string;
  data: FeatureCollection;
  layers: readonly OverlayLayer[];
}

export type ScaleUnit = 'imperial' | 'metric' | 'nautical';

/** What features need from a map. Overlays survive basemap changes. */
export interface MapSurface {
  setBasemap(id: BasemapId): void;
  setScaleUnit(unit: ScaleUnit): void;
  setOverlay(overlay: MapOverlay): void;
  fitTo(points: readonly LatLon[]): void;
  /** Returns an unsubscribe function. */
  onClick(listener: (point: LatLon) => void): () => void;
  /** Called when the basemap or its tiles fail to load. Returns an unsubscribe function. */
  onError(listener: () => void): () => void;
  destroy(): void;
}
