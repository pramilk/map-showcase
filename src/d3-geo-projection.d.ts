// The package ships no types and none are published, so these cover the projections this site uses.
declare module 'd3-geo-projection' {
  import type { GeoProjection } from 'd3-geo';

  export function geoCylindricalEqualArea(): GeoProjection & { parallel(degrees: number): GeoProjection };
  export function geoInterruptedHomolosine(): GeoProjection;
  export function geoMollweide(): GeoProjection;
  export function geoRobinson(): GeoProjection;
  export function geoSinusoidal(): GeoProjection;
  export function geoWinkel3(): GeoProjection;

  /** The bare formulas, which take longitude and latitude in radians and give x and y on a sphere of radius 1. */
  export function geoCylindricalEqualAreaRaw(phi0: number): (lambda: number, phi: number) => [number, number];
  export function geoMollweideRaw(lambda: number, phi: number): [number, number];
  export function geoRobinsonRaw(lambda: number, phi: number): [number, number];
  export function geoSinusoidalRaw(lambda: number, phi: number): [number, number];
  export function geoWinkel3Raw(lambda: number, phi: number): [number, number];
}
