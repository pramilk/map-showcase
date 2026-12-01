// The package ships no types and none are published, so these cover the projections this site uses.
declare module 'd3-geo-projection' {
  import type { GeoProjection } from 'd3-geo';

  export function geoCylindricalEqualArea(): GeoProjection & { parallel(degrees: number): GeoProjection };
  export function geoInterruptedHomolosine(): GeoProjection;
  export function geoMollweide(): GeoProjection;
  export function geoRobinson(): GeoProjection;
  export function geoSinusoidal(): GeoProjection;
  export function geoWinkel3(): GeoProjection;
}
