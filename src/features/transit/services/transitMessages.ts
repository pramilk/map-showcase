import type { FeatureCollection, LineString, Point, Polygon } from 'geojson';
import type { CancelMessage, WorkerReply } from '../../../shared/workers/workerMessages';
import type { Place } from '../domain/ConnectionScan';
import type { FareTable } from '../domain/fares';
import type { Journey } from '../domain/journeys';
import type { RouteTimetable } from '../domain/routeTimetable';
import type { StopDeparturesAnswer } from '../domain/stopDepartures';
import type { DayKind, TransitAgency, VehicleKind } from '../domain/transitDay';
import type { LineProperties } from '../domain/transitLines';

export interface TimetableInfo {
  region: string;
  kind: DayKind;
  /** The day the timetable is taken from, and the days the feeds cover: YYYY-MM-DD. */
  date: string;
  validFrom: string;
  validUntil: string;
  agencies: TransitAgency[];
  /** Whether the walks followed the streets, rather than straight lines. */
  streets: boolean;
  /** What rides cost, where the feeds say. */
  fares?: Pick<FareTable, 'currency' | 'transferMinutes' | 'services' | 'links'>;
}

export interface ReachJob {
  type: 'reach';
  region: string;
  kind: DayKind;
  /** The pin: where the map starts from, or with `arrive`, where it ends. */
  origin: Place;
  /** Seconds after midnight: when to leave, or with `arrive`, when to be there by. */
  time: number;
  arrive?: boolean;
  windowMinutes: number;
  maxMinutes: number;
  /** How fast the visitor walks; the usual pace where left out. */
  walkKmh?: number;
  /** The longest walk to the first stop and from the last, in minutes; as far as the walks were built where left out. */
  maxWalkMinutes?: number;
}

export interface PlanJob {
  type: 'plan';
  region: string;
  kind: DayKind;
  from: Place;
  to: Place;
  /** Seconds after midnight: when to leave, or with `arrive`, when to be there by. */
  time: number;
  arrive?: boolean;
  count: number;
  /** How fast the visitor walks; the usual pace where left out. */
  walkKmh?: number;
  /** The longest walk to the first stop and from the last, in minutes; as far as the walks were built where left out. */
  maxWalkMinutes?: number;
  /** Asks the agencies how late the first ride of each way is, for trips leaving about now. */
  live?: boolean;
}

/** Every line of the day, to draw on the map. */
export interface LinesJob {
  type: 'lines';
  region: string;
  kind: DayKind;
}

/** One route's timetable for the day. */
export interface TimetableJob {
  type: 'timetable';
  region: string;
  kind: DayKind;
  route: number;
}

/** Every stop of the day, to draw on the map. */
export interface StopsJob {
  type: 'stops';
  region: string;
  kind: DayKind;
}

/** What leaves one stop after a time. */
export interface StopJob {
  type: 'stop';
  region: string;
  kind: DayKind;
  stop: number;
  /** Seconds after midnight. */
  from: number;
  /** From now, with the times the vehicles are now due, in place of `from`. */
  live?: boolean;
}

/** Where the vehicles of some routes are now, each going one way. `tick` only makes each refresh a new job. */
export interface VehiclesJob {
  type: 'vehicles';
  region: string;
  kind: DayKind;
  want: { route: number; headsign: string }[];
  tick: number;
}

export type TransitJob = ReachJob | PlanJob | LinesJob | TimetableJob | StopsJob | StopJob | VehiclesJob;

/** A vehicle on the map: its route's name and colours where the timetable knows it. */
export interface VehicleProperties {
  index: number;
  /** The route, by number into the day's routes, or -1. */
  route: number;
  name: string;
  color: string;
  ink: string;
  vehicle: VehicleKind;
  headsign: string;
  /** The vehicle's number, as the agency gives it. */
  label: string;
  /** Seconds since it was last heard from. */
  age: number;
  /** Which way it is going, in degrees clockwise from north, or -1 where that is not known. */
  bearing: number;
  /** Its marker and its pointer, drawn on demand (vehicleMarker.ts). */
  icon: string;
  heading: string;
}

export interface VehiclesAnswer {
  type: 'vehicles';
  info: TimetableInfo;
  vehicles: FeatureCollection<Point, VehicleProperties>;
  /** Whether any live feed could be reached. */
  reached: boolean;
}

/** Each hexagon's minutes: typical (`m`), quickest (`lo`) and slowest (`hi`) of the departures sampled. */
export interface HexProperties {
  index: number;
  m: number;
  lo: number;
  /** -1 when some departure does not get there within the limit. */
  hi: number;
  /** The routes taken to get there at the typical time, as numbers into the answer's `routes`, such as "12>40"; empty
   * on foot. */
  via: string;
  /** Seconds after midnight that the typical trip leaves at, or with `arrive` gets there by: to plan it again. */
  t: number;
}

/** A route as a coloured pill. */
export interface RouteChip {
  name: string;
  color: string;
  textColor: string;
  vehicle: VehicleKind;
}

export interface ReachAnswer {
  type: 'reach';
  info: TimetableInfo;
  hexes: FeatureCollection<Polygon, HexProperties>;
  samples: number;
  /** The routes the hexagons name, by number, with what is needed to show them. */
  routes: Record<number, RouteChip>;
  /** Whether any stop is within a walk of the start. */
  nearStop: boolean;
}

export interface PlanAnswer {
  type: 'plan';
  info: TimetableInfo;
  journeys: Journey[];
  /** The last ride of the day back from B to A, when there is one: seconds after midnight, which may pass 24 hours. */
  lastBack: { depart: number; arrive: number } | null;
}

export interface LinesAnswer {
  type: 'lines';
  info: TimetableInfo;
  lines: FeatureCollection<LineString, LineProperties>;
}

export interface TimetableAnswer {
  type: 'timetable';
  info: TimetableInfo;
  timetable: RouteTimetable | null;
}

export interface StopsAnswer {
  type: 'stops';
  info: TimetableInfo;
  stops: FeatureCollection<Point, { index: number; name: string }>;
}

export interface StopAnswer {
  type: 'stop';
  info: TimetableInfo;
  stop: number;
  departures: StopDeparturesAnswer;
  routes: Record<number, RouteChip>;
  /** Asked for live: the seconds after midnight the departures are from, and whether live data was had. */
  live?: { from: number; reached: boolean };
}

export type TransitAnswer =
  | ReachAnswer
  | PlanAnswer
  | LinesAnswer
  | TimetableAnswer
  | StopsAnswer
  | StopAnswer
  | VehiclesAnswer;

/** Sent while the timetable downloads, before the first answer from it. */
export interface TransitProgress {
  loading: true;
}

export interface TransitRequest {
  id: number;
  job: TransitJob;
}

export type TransitMessage = TransitRequest | CancelMessage;
export type TransitReply = WorkerReply<TransitProgress, TransitAnswer>;
