import { sphericalBearing, sphericalDistance, vincentyInverse } from '../geo/geodesy';
import type { LatLon } from '../geo/LatLon';

export interface RouteLeg {
  from: LatLon;
  to: LatLon;
  metres: number;
  /** Degrees clockwise from north; NaN when both ends are the same point. */
  bearing: number;
}

/** An ordered, immutable list of points and the geodesic legs between them. */
export class GeoPath {
  static readonly MAX_POINTS = 50;

  readonly points: readonly LatLon[];
  readonly legs: readonly RouteLeg[];
  readonly totalMetres: number;

  constructor(points: readonly LatLon[] = []) {
    this.points = points.slice(0, GeoPath.MAX_POINTS);
    this.legs = this.points.flatMap((to, index) => {
      const from = this.points[index - 1];
      return from ? [GeoPath.#leg(from, to)] : [];
    });
    this.totalMetres = this.legs.reduce((sum, leg) => sum + leg.metres, 0);
  }

  get isFull(): boolean {
    return this.points.length >= GeoPath.MAX_POINTS;
  }

  add(point: LatLon): GeoPath {
    return this.isFull ? this : new GeoPath([...this.points, point]);
  }

  moveTo(index: number, point: LatLon): GeoPath {
    if (!this.points[index]) return this;
    return new GeoPath(this.points.map((existing, i) => (i === index ? point : existing)));
  }

  removeAt(index: number): GeoPath {
    return new GeoPath(this.points.filter((_, i) => i !== index));
  }

  static #leg(from: LatLon, to: LatLon): RouteLeg {
    // Vincenty does not converge for nearly antipodal points; fall back to the sphere.
    const geodesic = vincentyInverse(from, to);
    return {
      from,
      to,
      metres: geodesic?.distance ?? sphericalDistance(from, to),
      bearing: geodesic?.initialBearing ?? sphericalBearing(from, to),
    };
  }
}
