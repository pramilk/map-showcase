import type { BasemapId } from './basemaps';
import type { MapCamera } from './MapCamera';
import type { ScaleUnit } from './MapSurface';

export interface MapOptions {
  basemap: BasemapId;
  scaleUnit: ScaleUnit;
  /** Where to open. Without it the map opens near the visitor. */
  camera?: MapCamera | undefined;
  /** A tool panel floats over the left of the map. */
  panelBeside?: boolean | undefined;
}
