// A grid of pointy-top hexagons laid on a region's flat plane, named by axial coordinates (q, r). See Red Blob Games,
// "Hexagonal Grids", for the arithmetic. Hexagons, unlike squares, have neighbours all the same distance away, so a
// map of times on them shows no stair steps.

import type { LocalPlane } from './walking';

const ROOT3 = Math.sqrt(3);

export class HexGrid {
  /** `size` is the hexagon's radius, centre to corner, in metres. */
  constructor(
    readonly plane: LocalPlane,
    readonly size: number,
  ) {}

  /** Distance between the centres of neighbours. */
  get spacing(): number {
    return ROOT3 * this.size;
  }

  centreX(q: number, r: number): number {
    return this.size * ROOT3 * (q + r / 2);
  }
  centreY(r: number): number {
    return this.size * 1.5 * r;
  }

  /** The hexagon a point in the plane falls in. */
  at(x: number, y: number): { q: number; r: number } {
    const fq = ((ROOT3 / 3) * x - y / 3) / this.size;
    const fr = ((2 / 3) * y) / this.size;
    const fs = -fq - fr;
    let q = Math.round(fq);
    let r = Math.round(fr);
    const s = Math.round(fs);
    const dq = Math.abs(q - fq);
    const dr = Math.abs(r - fr);
    const ds = Math.abs(s - fs);
    if (dq > dr && dq > ds) q = -r - s;
    else if (dr > ds) r = -q - s;
    return { q: q || 0, r: r || 0 };
  }

  /** The corners, as [lon, lat], closed, going round counter-clockwise as GeoJSON wants. */
  ring(q: number, r: number): [number, number][] {
    const x = this.centreX(q, r);
    const y = this.centreY(r);
    const ring: [number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const angle = (Math.PI / 180) * (60 * (i % 6) - 30);
      ring.push([
        round(this.plane.lon(x + this.size * Math.cos(angle))),
        round(this.plane.lat(y + this.size * Math.sin(angle))),
      ]);
    }
    return ring;
  }
}

/** Six decimals: about 10 cm, enough for a map, and shorter to send. */
const round = (degrees: number) => Math.round(degrees * 1e6) / 1e6;

/** One number for a hexagon, for use as a key. */
export const hexKey = (q: number, r: number) => (q + 0x100000) * 0x200000 + (r + 0x100000);
export const hexOfKey = (key: number) => ({
  q: Math.floor(key / 0x200000) - 0x100000,
  r: (key % 0x200000) - 0x100000,
});
