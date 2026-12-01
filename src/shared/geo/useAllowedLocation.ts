import { useEffect, useState } from 'react';
import type { LatLon } from './LatLon';

/**
 * Where the visitor is, but only if the browser already lets this site know. It never asks: a permission prompt that
 * nobody expected is not worth a better ranking of suggestions. The position stays in memory and is not stored.
 */
export function useAllowedLocation(): LatLon | null {
  const [position, setPosition] = useState<LatLon | null>(null);
  useEffect(() => {
    let current = true;
    const permissions = typeof navigator === 'undefined' ? undefined : navigator.permissions;
    if (!permissions || !navigator.geolocation) return;
    permissions
      .query({ name: 'geolocation' })
      .then(({ state }) => {
        if (state !== 'granted') return;
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => current && setPosition({ lat: coords.latitude, lon: coords.longitude }),
          () => undefined,
          { maximumAge: 600_000, timeout: 8000 },
        );
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);
  return position;
}
