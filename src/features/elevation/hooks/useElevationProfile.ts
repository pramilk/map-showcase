import { useEffect, useState } from 'react';
import type { GeoPath } from '../../../shared/path/GeoPath';
import { type DrawnLeg, totalMetres } from '../../../shared/path/PathGeometry';
import type { ElevationSource } from '../../../shared/terrain/ElevationSource';
import { type PathSample, samplePath } from '../domain/samplePath';

export interface ProfilePoint extends PathSample {
  elevation: number;
}

export type ProfileState =
  | { status: 'empty' }
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; profile: ProfilePoint[] };

const SAMPLES = 200;
/** Waits for a dragged point to settle before fetching. */
const DELAY_MS = 200;

export function useElevationProfile(path: GeoPath, legs: readonly DrawnLeg[], source: ElevationSource): ProfileState {
  const [state, setState] = useState<ProfileState>({ status: 'empty' });

  useEffect(() => {
    const samples = samplePath(path.points[0], legs, SAMPLES);
    if (samples.length === 0) {
      setState({ status: 'empty' });
      return;
    }
    const controller = new AbortController();
    // The old profile stays up while the next loads, so dragging does not make the chart flash.
    setState((current) => (current.status === 'ready' ? current : { status: 'loading' }));
    const timer = setTimeout(async () => {
      try {
        const points = samples.map((sample) => sample.point);
        const heights = await source.elevations(points, totalMetres(legs), controller.signal);
        const profile = samples.map((sample, index) => ({ ...sample, elevation: heights[index] ?? 0 }));
        setState({ status: 'ready', profile });
      } catch {
        if (!controller.signal.aborted) setState({ status: 'failed' });
      }
    }, DELAY_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [path, legs, source]);

  return state;
}
