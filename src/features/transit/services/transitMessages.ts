import type { FeatureCollection, LineString, Polygon } from 'geojson';
import type { CancelMessage, WorkerReply } from '../../../shared/workers/workerMessages';
import type { Place } from '../domain/ConnectionScan';
import type { Journey } from '../domain/journeys';
import type { DayKind, TransitAgency } from '../domain/transitDay';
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
}

export interface ReachJob {
  type: 'reach';
  region: string;
  kind: DayKind;
  origin: Place;
  /** Seconds after midnight. */
  leave: number;
  windowMinutes: number;
  maxMinutes: number;
}

export interface PlanJob {
  type: 'plan';
  region: string;
  kind: DayKind;
  from: Place;
  to: Place;
  leave: number;
  count: number;
}

/** Every line of the day, to draw on the map. */
export interface LinesJob {
  type: 'lines';
  region: string;
  kind: DayKind;
}

export type TransitJob = ReachJob | PlanJob | LinesJob;

/** Each hexagon's minutes: typical (`m`), quickest (`lo`) and slowest (`hi`) of the departures sampled. */
export interface HexProperties {
  index: number;
  m: number;
  lo: number;
  hi: number;
}

export interface ReachAnswer {
  type: 'reach';
  info: TimetableInfo;
  hexes: FeatureCollection<Polygon, HexProperties>;
  samples: number;
  /** Whether any stop is within a walk of the start. */
  nearStop: boolean;
}

export interface PlanAnswer {
  type: 'plan';
  info: TimetableInfo;
  journeys: Journey[];
}

export interface LinesAnswer {
  type: 'lines';
  info: TimetableInfo;
  lines: FeatureCollection<LineString, LineProperties>;
}

export type TransitAnswer = ReachAnswer | PlanAnswer | LinesAnswer;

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
