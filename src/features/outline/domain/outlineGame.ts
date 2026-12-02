// The rules of the outline game: which places are asked about, how a round is made up, and what counts as the right
// answer. No drawing here.
import { geoArea } from 'd3-geo';

export type OutlineSet = 'countries' | 'states';
export type Level = 'easy' | 'medium' | 'hard';
export type Answering = 'choose' | 'type';

/** A place, its rings as d3 wants them, and its size on the globe. */
export interface Place {
  id: string;
  /** The name to be guessed, written out in full. */
  name: string;
  polygons: readonly (readonly (readonly number[])[])[];
  /** Steradians, which says how big it is without any map's stretching. */
  area: number;
}

export interface RawShape {
  id: string;
  name: string;
  polygons: readonly (readonly (readonly number[])[])[];
}

/** Natural Earth's short names, written out; what a person would say. */
const FULL_NAMES: Record<string, string> = {
  'Dem. Rep. Congo': 'Democratic Republic of the Congo',
  Congo: 'Republic of the Congo',
  'Dominican Rep.': 'Dominican Republic',
  'United States of America': 'United States',
  'Central African Rep.': 'Central African Republic',
  'Eq. Guinea': 'Equatorial Guinea',
  eSwatini: 'Eswatini',
  'Solomon Is.': 'Solomon Islands',
  'Bosnia and Herz.': 'Bosnia and Herzegovina',
  Macedonia: 'North Macedonia',
  'S. Sudan': 'South Sudan',
};

/**
 * Left out: places whose status is disputed (so that no side is taken), territories and the polar lands, none of which
 * are countries that a visitor can be expected to name.
 */
const LEFT_OUT = new Set([
  'W. Sahara',
  'Falkland Is.',
  'Fr. S. Antarctic Lands',
  'Antarctica',
  'N. Cyprus',
  'Somaliland',
  'Kosovo',
  'Palestine',
  'Taiwan',
  'Puerto Rico',
  'New Caledonia',
]);

/** The rings of a place as a GeoJSON shape. */
export const geometryOf = (polygons: RawShape['polygons']) => ({
  type: 'MultiPolygon' as const,
  coordinates: polygons.map((rings) =>
    rings.map((flat) =>
      Array.from({ length: flat.length / 2 }, (_, i): [number, number] => [flat[2 * i] ?? 0, flat[2 * i + 1] ?? 0]),
    ),
  ),
});

/** The places of a set, named and measured. */
export function placesOf(set: OutlineSet, shapes: readonly RawShape[]): Place[] {
  return shapes
    .filter((shape) => set === 'states' || !LEFT_OUT.has(shape.name))
    .map((shape) => ({
      id: shape.id,
      name: FULL_NAMES[shape.name] ?? shape.name,
      polygons: shape.polygons,
      area: geoArea(geometryOf(shape.polygons)),
    }));
}

/** How many of the biggest places each level asks about, for each set. */
const REACH: Record<OutlineSet, Record<Level, number>> = {
  countries: { easy: 50, medium: 110, hard: Number.POSITIVE_INFINITY },
  states: { easy: 20, medium: 35, hard: Number.POSITIVE_INFINITY },
};

/** The places asked about at a level: the bigger ones are the easier to know. */
export function askedAt(places: readonly Place[], set: OutlineSet, level: Level): Place[] {
  return [...places].sort((a, b) => b.area - a.area).slice(0, REACH[set][level]);
}

/** A repeatable stream of numbers from 0 to 1, so that a round can be made again from its seed. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export interface Question {
  place: Place;
  /** Names to choose from, the right one among them, in no fixed place. */
  choices: string[];
}

export const CHOICES = 4;
export const ROUND_LENGTH = 10;

/**
 * The questions of a round: places chosen at random from those asked about, and for each a few other names of the same
 * set to be mistaken for it (never one that means the same, so no choice is right but one).
 */
export function newRound(
  asked: readonly Place[],
  everyPlace: readonly Place[],
  random: () => number,
  length = ROUND_LENGTH,
): Question[] {
  return shuffled(asked, random)
    .slice(0, length)
    .map((place) => {
      const others = shuffled(
        everyPlace.filter((other) => other.id !== place.id),
        random,
      ).slice(0, CHOICES - 1);
      return { place, choices: shuffled([place.name, ...others.map((other) => other.name)], random) };
    });
}

/** Other names that people use, which are as right as the one in the list. */
const ALIASES: Record<string, string> = {
  usa: 'united states',
  us: 'united states',
  america: 'united states',
  'united states of america': 'united states',
  uk: 'united kingdom',
  britain: 'united kingdom',
  'great britain': 'united kingdom',
  england: 'united kingdom',
  drc: 'democratic republic of the congo',
  'dr congo': 'democratic republic of the congo',
  'congo kinshasa': 'democratic republic of the congo',
  'congo brazzaville': 'republic of the congo',
  'ivory coast': 'cote divoire',
  burma: 'myanmar',
  'czech republic': 'czechia',
  swaziland: 'eswatini',
  holland: 'netherlands',
  macedonia: 'north macedonia',
  'east timor': 'timor-leste',
  uae: 'united arab emirates',
  'the gambia': 'gambia',
  'the bahamas': 'bahamas',
};

/** A name as it is compared: no capitals, accents, "the", punctuation or doubled spaces. */
export function plain(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9-]+/g, ' ')
    .trim()
    .replace(/^the /, '');
}

/** Whether a typed guess names the place: a different spelling, or a common alternative, is still right. */
export function isRight(guess: string, place: Pick<Place, 'name'>): boolean {
  const typed = plain(guess);
  if (!typed) return false;
  return (ALIASES[typed] ?? typed) === plain(place.name);
}

export interface Answer {
  /** What was chosen or typed, or null if the question was skipped. */
  given: string | null;
  right: boolean;
}

export const scoreOf = (answers: readonly Answer[]) => answers.filter((answer) => answer.right).length;

/** The longest run of right answers in a row. */
export function bestRun(answers: readonly Answer[]): number {
  let run = 0;
  let best = 0;
  for (const { right } of answers) {
    run = right ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** A line to go with a score out of ten, or out of `of`. */
export function verdict(score: number, of: number): string {
  const share = of === 0 ? 0 : score / of;
  if (share === 1) return 'A perfect round. You know your map.';
  if (share >= 0.8) return 'Very good: nearly all of them.';
  if (share >= 0.5) return 'A fair round. The ones you missed are below.';
  return 'A hard round. The ones you missed are below, to learn from.';
}
