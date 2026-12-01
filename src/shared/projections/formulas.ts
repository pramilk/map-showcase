// The projections of the Map projection explorer written out as the plain formulas the blog explains them with. They
// work on a sphere of radius 1, with longitude λ and latitude φ in radians (λ from the central meridian), and give x to
// the east and y to the north. The explorer itself draws with d3; src/shared/projections/formulas.test.ts checks every
// formula here against d3's own, so that the articles' maths is the maths on the map.

export type Xy = [number, number];

const { sin, cos, tan, atan2, asin, acos, log, sqrt, PI, abs, sign } = Math;
const HALF_PI = PI / 2;

// --- Cylindrical: the sphere wrapped in a cylinder ----------------------------------------------------------------

export const equirectangular = (lambda: number, phi: number): Xy => [lambda, phi];

export const mercator = (lambda: number, phi: number): Xy => [lambda, log(tan(PI / 4 + phi / 2))];

/** Equal-area on a cylinder that cuts the sphere at latitude `phi0`; Gall–Peters is 45°. */
export const cylindricalEqualArea =
  (phi0: number) =>
  (lambda: number, phi: number): Xy => [lambda * cos(phi0), sin(phi) / cos(phi0)];

export const galPeters = cylindricalEqualArea(PI / 4);

/** Mercator turned on its side, so that the line of no distortion is a meridian: λ is from the central meridian. */
export const transverseMercator = (lambda: number, phi: number): Xy => {
  const b = cos(phi) * sin(lambda);
  return [log((1 + b) / (1 - b)) / 2, atan2(tan(phi), cos(lambda))];
};

// --- Pseudocylindrical: straight parallels, meridians that bend --------------------------------------------------

export const sinusoidal = (lambda: number, phi: number): Xy => [lambda * cos(phi), phi];

/**
 * The auxiliary angle θ of Mollweide, from 2θ + sin 2θ = π sin φ. There is no formula for θ, so it is found by Newton's
 * method, on the angle 2θ, which starts well from φ itself.
 */
export function mollweideAngle(phi: number): number {
  if (abs(phi) >= HALF_PI - 1e-9) return sign(phi) * HALF_PI;
  let doubled = phi;
  for (let i = 0; i < 50; i++) {
    const step = (doubled + sin(doubled) - PI * sin(phi)) / (1 + cos(doubled));
    doubled -= step;
    if (abs(step) < 1e-13) break;
  }
  return doubled / 2;
}

export const mollweide = (lambda: number, phi: number): Xy => {
  const theta = mollweideAngle(phi);
  return [((2 * sqrt(2)) / PI) * lambda * cos(theta), sqrt(2) * sin(theta)];
};

const EARTH = { a1: 1.340264, a2: -0.081106, a3: 0.000893, a4: 0.003796 };

export const equalEarth = (lambda: number, phi: number): Xy => {
  const { a1, a2, a3, a4 } = EARTH;
  const theta = asin((sqrt(3) / 2) * sin(phi));
  const t2 = theta * theta;
  const t6 = t2 * t2 * t2;
  return [
    (2 * sqrt(3) * lambda * cos(theta)) / (3 * (9 * a4 * t6 * t2 + 7 * a3 * t6 + 3 * a2 * t2 + a1)),
    theta * (a4 * t6 * t2 + a3 * t6 + a2 * t2 + a1),
  ];
};

export const naturalEarth = (lambda: number, phi: number): Xy => {
  const p2 = phi * phi;
  const p4 = p2 * p2;
  return [
    lambda * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))),
  ];
};

/**
 * Robinson has no formula: Arthur Robinson chose, by eye, how long each parallel is and how far from the equator it
 * lies, every five degrees. In between, a smooth curve is fitted through the table.
 * [length of the parallel, distance from the equator], each as a share of the equator's length; the first row is −5°.
 */
export const ROBINSON_TABLE: readonly (readonly [number, number])[] = [
  [0.9986, -0.062],
  [1.0, 0.0],
  [0.9986, 0.062],
  [0.9954, 0.124],
  [0.99, 0.186],
  [0.9822, 0.248],
  [0.973, 0.31],
  [0.96, 0.372],
  // biome-ignore lint/suspicious/noApproximativeNumericConstant: a number from Robinson's table, not a constant
  [0.9427, 0.434],
  [0.9216, 0.4958],
  [0.8962, 0.5571],
  [0.8679, 0.6176],
  [0.835, 0.6769],
  [0.7986, 0.7346],
  [0.7597, 0.7903],
  [0.7186, 0.8435],
  [0.6732, 0.8936],
  [0.6213, 0.9394],
  [0.5722, 0.9761],
  [0.5322, 1.0],
];

/** Turns Robinson's table of distances (a share of the pole's) into the radius-1 sphere's units. */
const ROBINSON_Y = 1.593415793900743;

export const robinson = (lambda: number, phi: number): Xy => {
  const row = Math.min(18, (abs(phi) * 36) / PI);
  const i = Math.floor(row);
  const t = row - i;
  const at = (k: number) => ROBINSON_TABLE[Math.min(19, k)] as readonly [number, number];
  const [ax, ay] = at(i);
  const [bx, by] = at(i + 1);
  const [cx, cy] = at(i + 2);
  // A parabola through three neighbouring rows of the table.
  const along = (a: number, b: number, c: number) => b + (t * (c - a)) / 2 + (t * t * (c - 2 * b + a)) / 2;
  return [lambda * along(ax, bx, cx), sign(phi) * ROBINSON_Y * along(ay, by, cy)];
};

/** Winkel tripel: the average of the equirectangular map (true at 50.46°) and Aitoff's azimuthal map. */
export const winkelTripel = (lambda: number, phi: number): Xy => {
  const phi1 = acos(2 / PI);
  const alpha = acos(cos(phi) * cos(lambda / 2));
  const sinc = alpha === 0 ? 1 : sin(alpha) / alpha;
  return [(lambda * cos(phi1) + (2 * cos(phi) * sin(lambda / 2)) / sinc) / 2, (phi + sin(phi) / sinc) / 2];
};

// --- Azimuthal: the sphere laid on a plane touching it at the centre ---------------------------------------------

export type Azimuthal = 'orthographic' | 'stereographic' | 'gnomonic' | 'equidistant' | 'equal-area';

/** The factor that turns the angle `c` from the centre into a distance from the middle of the map, divided by sin c. */
const STRETCH: Record<Azimuthal, (cosC: number) => number> = {
  orthographic: () => 1,
  stereographic: (cosC) => 2 / (1 + cosC),
  gnomonic: (cosC) => 1 / cosC,
  equidistant: (cosC) => (cosC >= 1 ? 1 : acos(cosC) / sqrt(1 - cosC * cosC)),
  'equal-area': (cosC) => sqrt(2 / (1 + cosC)),
};

/** The distance from the middle of the map of a point `c` radians from the centre. */
export const azimuthalRadius = (kind: Azimuthal, c: number): number => sin(c) * STRETCH[kind](cos(c));

/** A point seen from a centre (λ0, φ0), all in radians. */
export function azimuthal(kind: Azimuthal, centre: Xy, [lambda, phi]: Xy): Xy {
  const [lambda0, phi0] = centre;
  const dLambda = lambda - lambda0;
  const cosC = sin(phi0) * sin(phi) + cos(phi0) * cos(phi) * cos(dLambda);
  const k = STRETCH[kind](cosC);
  return [k * cos(phi) * sin(dLambda), k * (cos(phi0) * sin(phi) - sin(phi0) * cos(phi) * cos(dLambda))];
}

// --- Conic: the sphere wrapped in a cone ------------------------------------------------------------------------

const tanFrom = (phi: number) => tan(PI / 4 + phi / 2);

/** Lambert conformal conic with standard parallels φ1 and φ2; y is measured from the equator. */
export const lambertConformalConic =
  (phi1: number, phi2: number) =>
  (lambda: number, phi: number): Xy => {
    const n = phi1 === phi2 ? sin(phi1) : log(cos(phi1) / cos(phi2)) / log(tanFrom(phi2) / tanFrom(phi1));
    const f = (cos(phi1) * tanFrom(phi1) ** n) / n;
    const rho = f / tanFrom(phi) ** n;
    return [rho * sin(n * lambda), f - rho * cos(n * lambda)];
  };

/** Albers equal-area conic with standard parallels φ1 and φ2; y is measured from the equator. */
export const albers =
  (phi1: number, phi2: number) =>
  (lambda: number, phi: number): Xy => {
    const n = (sin(phi1) + sin(phi2)) / 2;
    const c = cos(phi1) ** 2 + 2 * n * sin(phi1);
    const rho = sqrt(c - 2 * n * sin(phi)) / n;
    const rho0 = sqrt(c) / n;
    return [rho * sin(n * lambda), rho0 - rho * cos(n * lambda)];
  };
