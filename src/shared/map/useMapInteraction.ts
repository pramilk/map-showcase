import { useEffect, useRef } from 'react';
import type { LatLon } from '../geo/LatLon';
import type { MapCamera } from './MapCamera';
import type { MapSurface } from './MapSurface';

export interface MapInteraction {
  /** The camera from the page address, if it has one. */
  camera: MapCamera | null;
  /** The places to frame when the address has no camera. Read once, when the map is ready. */
  points: readonly LatLon[];
  /** The layer whose features can be dragged. */
  dragLayerId: string;
  // Pass the same functions on every render.
  onCamera: (camera: MapCamera) => void;
  onClick: (point: LatLon) => void;
  onDrag: (index: number, point: LatLon) => void;
  /** Where a pin that was moved is let go. Also the same function on every render. */
  onDragEnd?: (index: number, point: LatLon) => void;
}

/** Connects a map to a tool: restores or reports the view, and passes on clicks and drags. */
export function useMapInteraction(surface: MapSurface | null, interaction: MapInteraction): void {
  const { camera, points, dragLayerId, onCamera, onClick, onDrag, onDragEnd } = interaction;
  const initial = useRef({ points, camera });
  if (!surface) initial.current = { points, camera };

  useEffect(() => {
    if (!surface) return;
    // A link with a camera restores it exactly; one with only points frames them.
    if (!initial.current.camera) surface.fitTo(initial.current.points);
    const stops = [
      surface.onCamera(onCamera),
      surface.onClick(onClick),
      surface.onDrag(dragLayerId, onDrag, onDragEnd),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [surface, dragLayerId, onCamera, onClick, onDrag, onDragEnd]);

  // Follows the address bar when it is edited; a camera the map reported itself changes nothing.
  useEffect(() => {
    if (camera) surface?.setCamera(camera);
  }, [surface, camera]);
}
