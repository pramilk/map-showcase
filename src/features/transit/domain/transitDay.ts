// One day of a region's transit timetable, as the build writes it and the browser reads it.
//
// Trips that call at the same stops in the same order share a pattern, so a stop list is stored once. A trip is its
// pattern, its first departure and, for each stop, when it arrives and leaves, counted in seconds from that departure.

/** The kinds of vehicle, as GTFS numbers them (route_type). */
export type VehicleKind =
  | 'tram'
  | 'subway'
  | 'rail'
  | 'bus'
  | 'ferry'
  | 'cable'
  | 'gondola'
  | 'funicular'
  | 'trolleybus'
  | 'monorail';

export interface TransitAgency {
  name: string;
  url: string;
}

export interface TransitRoute {
  /** What riders call it: "40", "1 Line", "South Lake Union Streetcar". */
  name: string;
  /** Where it goes, when the feed says. */
  description: string;
  kind: VehicleKind;
  /** #rrggbb, or '' when the feed gives none. */
  color: string;
  textColor: string;
  agency: number;
}

/** Which day of the week a timetable is for. */
export type DayKind = 'weekday' | 'saturday' | 'sunday';

export interface TransitDay {
  /** The region's id, such as 'seattle'. */
  region: string;
  kind: DayKind;
  /** The date the timetable was taken from, YYYY-MM-DD. */
  date: string;
  /** The first and last days the feeds cover, YYYY-MM-DD. */
  validFrom: string;
  validUntil: string;
  /** An IANA time zone, such as America/Los_Angeles. */
  timeZone: string;
  agencies: TransitAgency[];
  routes: TransitRoute[];
  stopNames: string[];
  /** Microdegrees. */
  stopLat: Int32Array;
  stopLon: Int32Array;
  /** The stops of pattern p are patternStops[patternStart[p] .. patternStart[p + 1]). */
  patternStart: Uint32Array;
  patternStops: Uint32Array;
  headsigns: string[];
  tripPattern: Uint32Array;
  tripRoute: Uint32Array;
  tripHeadsign: Uint32Array;
  /** Seconds after midnight at the first stop; may pass 24 hours for trips that run late. */
  tripStart: Uint32Array;
  /** Trip t's times are at times[2 * timeStart[t] ..], an arrival and a departure for each stop of its pattern. */
  timeStart: Uint32Array;
  /** Seconds after the trip's first departure. */
  times: Uint16Array;
  /** The paths vehicles take: shape k is points shapeStart[k] .. shapeStart[k + 1] of shapeLon and shapeLat (microdegrees). */
  shapeStart: Uint32Array;
  shapeLon: Int32Array;
  shapeLat: Int32Array;
  /** Each pattern's shape, or -1 where the feed gives none. */
  patternShape: Int32Array;
  /** For each stop of each pattern, alongside patternStops: the segment of the pattern's shape it is beside. */
  patternCut: Uint32Array;
  /**
   * The feeds' own ids of each route, stop and trip, as "<feed>:<id>", so live data, which names them so, can be
   * matched to the timetable.
   */
  routeIds: string[];
  stopIds: string[];
  tripIds: string[];
}

/** The id a feed's route, stop or trip has in a day: "<feed>:<id>". */
export const feedId = (feed: string, id: string) => `${feed}:${id}`;

/** What has been built for a region: the small file the page reads first, to find its timetables. */
export interface TransitManifest {
  region: string;
  /** YYYY-MM-DD. */
  builtOn: string;
  validFrom: string;
  validUntil: string;
  days: { kind: DayKind; date: string; file: string; bytes: number }[];
  /** The walks along the streets around the stops, shared by every day; absent where they were not built. */
  walk?: { file: string; bytes: number };
  /** What rides cost, as JSON (FareTable); absent where the feeds do not say. */
  fares?: { file: string; bytes: number };
}

/** Where the site serves transit files from. */
export const TRANSIT_PATH = '/data/transit/';
/** A region's files are kept together under its own folder, and its manifest is called this in it. */
export const MANIFEST_NAME = 'manifest.json';
export const manifestFile = (region: string) => `${region}/${MANIFEST_NAME}`;
/** A file of a region, by its name in the manifest. */
export const regionFile = (region: string, file: string) => `${region}/${file}`;

export const stopCount = (day: TransitDay) => day.stopNames.length;
export const tripCount = (day: TransitDay) => day.tripPattern.length;

/** The stops trip `trip` calls at, as indexes into the stop lists. */
export function stopsOfTrip(day: TransitDay, trip: number): Uint32Array {
  const pattern = day.tripPattern[trip] ?? 0;
  return day.patternStops.subarray(day.patternStart[pattern], day.patternStart[pattern + 1]);
}
