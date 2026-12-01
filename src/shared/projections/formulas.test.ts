import {
  geoAzimuthalEqualAreaRaw,
  geoAzimuthalEquidistantRaw,
  geoConicConformalRaw,
  geoConicEqualAreaRaw,
  geoEqualEarthRaw,
  geoEquirectangularRaw,
  geoGnomonicRaw,
  geoMercatorRaw,
  geoNaturalEarth1Raw,
  geoOrthographicRaw,
  geoStereographicRaw,
  geoTransverseMercator,
} from 'd3-geo';
import {
  geoCylindricalEqualAreaRaw,
  geoMollweideRaw,
  geoRobinsonRaw,
  geoSinusoidalRaw,
  geoWinkel3Raw,
} from 'd3-geo-projection';
import { describe, expect, it } from 'vitest';
import {
  albers,
  azimuthal,
  azimuthalRadius,
  cylindricalEqualArea,
  equalEarth,
  equirectangular,
  galPeters,
  lambertConformalConic,
  mercator,
  mollweide,
  naturalEarth,
  robinson,
  sinusoidal,
  transverseMercator,
  winkelTripel,
  type Xy,
} from './formulas';

const RAD = Math.PI / 180;
/** Longitudes and latitudes to compare at, in degrees; the poles and the date line are left to the edge cases below. */
const POINTS: Xy[] = [];
for (const lat of [-80, -47.6, -12, 0, 5, 33, 47.6, 66.5, 84]) {
  for (const lon of [-170, -122.3, -45, 0, 12, 90, 160]) POINTS.push([lon * RAD, lat * RAD]);
}

type Raw = (lambda: number, phi: number) => number[];
const agree = (ours: (l: number, p: number) => Xy, d3: Raw, tolerance = 1e-9) => {
  for (const [lambda, phi] of POINTS) {
    const [x, y] = ours(lambda, phi);
    const [dx, dy] = d3(lambda, phi) as Xy;
    expect(x, `x at ${lambda / RAD}, ${phi / RAD}`).toBeCloseTo(dx, -Math.log10(tolerance));
    expect(y, `y at ${lambda / RAD}, ${phi / RAD}`).toBeCloseTo(dy, -Math.log10(tolerance));
  }
};

describe('the projection formulas of the blog', () => {
  it('agree with d3 for the cylindrical projections', () => {
    agree(equirectangular, geoEquirectangularRaw);
    agree(mercator, geoMercatorRaw);
    agree(galPeters, geoCylindricalEqualAreaRaw(Math.PI / 4));
    agree(cylindricalEqualArea(30 * RAD), geoCylindricalEqualAreaRaw(30 * RAD));
  });

  it('agree with d3 for transverse Mercator, which d3 turns on its side', () => {
    const d3 = geoTransverseMercator().scale(1).translate([0, 0]).center([0, 0]).rotate([0, 0, 0]);
    for (const [lambda, phi] of POINTS) {
      if (Math.abs(lambda) > 80 * RAD) continue;
      const [x, y] = transverseMercator(lambda, phi);
      const out = d3([lambda / RAD, phi / RAD]) as Xy;
      // d3's y runs downward.
      expect(x).toBeCloseTo(out[0], 9);
      expect(y).toBeCloseTo(-out[1], 9);
    }
  });

  it('agree with d3 for the pseudocylindrical projections', () => {
    agree(sinusoidal, geoSinusoidalRaw);
    agree(mollweide, geoMollweideRaw, 1e-7);
    agree(equalEarth, geoEqualEarthRaw);
    agree(naturalEarth, geoNaturalEarth1Raw);
    agree(robinson, geoRobinsonRaw);
    agree(winkelTripel, geoWinkel3Raw, 1e-7);
  });

  it('agree with d3 for the azimuthal projections seen from the middle of the map', () => {
    const centre: Xy = [0, 0];
    const looked: [Parameters<typeof azimuthal>[0], Raw][] = [
      ['orthographic', geoOrthographicRaw],
      ['stereographic', geoStereographicRaw],
      ['gnomonic', geoGnomonicRaw],
      ['equidistant', geoAzimuthalEquidistantRaw],
      ['equal-area', geoAzimuthalEqualAreaRaw],
    ];
    for (const [kind, d3] of looked) {
      for (const [lambda, phi] of POINTS) {
        // The far side of the Earth, and the edge of the gnomonic map, are not drawn.
        if (Math.cos(phi) * Math.cos(lambda) < 0.2) continue;
        const [x, y] = azimuthal(kind, centre, [lambda, phi]);
        // d3 draws the stereographic map half the size of the textbook one, with the same shape.
        const size = kind === 'stereographic' ? 2 : 1;
        const [dx, dy] = d3(lambda, phi) as Xy;
        expect(x, kind).toBeCloseTo(dx * size, 9);
        expect(y, kind).toBeCloseTo(dy * size, 9);
      }
    }
  });

  it('puts a point at the same distance from the middle whichever way the azimuthal map is turned', () => {
    // London from Seattle: about 7,700 km on the ground, 1.2 radians of arc.
    const seattle: Xy = [-122.33 * RAD, 47.61 * RAD];
    const london: Xy = [-0.12 * RAD, 51.5 * RAD];
    const arc = Math.acos(
      Math.sin(seattle[1]) * Math.sin(london[1]) +
        Math.cos(seattle[1]) * Math.cos(london[1]) * Math.cos(london[0] - seattle[0]),
    );
    for (const kind of ['orthographic', 'stereographic', 'gnomonic', 'equidistant', 'equal-area'] as const) {
      const [x, y] = azimuthal(kind, seattle, london);
      expect(Math.hypot(x, y), kind).toBeCloseTo(azimuthalRadius(kind, arc), 9);
    }
    // On the equidistant map, the distance from the middle is the angle itself.
    expect(azimuthalRadius('equidistant', arc)).toBeCloseTo(arc, 12);
  });

  it('agree with d3 for the conic projections', () => {
    agree(lambertConformalConic(33 * RAD, 45 * RAD), geoConicConformalRaw(33 * RAD, 45 * RAD), 1e-8);
    agree(albers(29.5 * RAD, 45.5 * RAD), geoConicEqualAreaRaw(29.5 * RAD, 45.5 * RAD), 1e-8);
  });

  it('keep what each is named for', () => {
    // Equal-area: the same share of the sphere takes the same share of the map, checked on a small cell at two latitudes.
    const cell = (project: (l: number, p: number) => Xy, lat: number) => {
      const d = 1e-4;
      const [x0, y0] = project(0.5, lat * RAD);
      const [x1, y1] = project(0.5 + d, lat * RAD);
      const [x2, y2] = project(0.5, lat * RAD + d);
      const area = Math.abs((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0));
      return area / (d * d * Math.cos(lat * RAD));
    };
    for (const project of [galPeters, sinusoidal, mollweide, equalEarth, albers(29.5 * RAD, 45.5 * RAD)]) {
      expect(cell(project, 10) / cell(project, 60)).toBeCloseTo(1, 3);
    }
    // Conformal: a small step east and a small step north are equally long, and at right angles.
    for (const project of [mercator, transverseMercator, lambertConformalConic(33 * RAD, 45 * RAD)]) {
      const d = 1e-6;
      const [x0, y0] = project(0.3, 0.8);
      const [x1, y1] = project(0.3 + d, 0.8);
      const [x2, y2] = project(0.3, 0.8 + d);
      expect(Math.hypot(x1 - x0, y1 - y0) / Math.cos(0.8)).toBeCloseTo(Math.hypot(x2 - x0, y2 - y0), 4);
      expect((x1 - x0) * (x2 - x0) + (y1 - y0) * (y2 - y0)).toBeCloseTo(0, 10);
    }
  });
});
