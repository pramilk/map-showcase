// Reads the parts of a GTFS-realtime feed the page uses: where each vehicle is, and when each trip is now expected at
// its stops. The feed is a protocol buffer (gtfs-realtime.proto); this reads just those fields, so no library is
// needed, and skips everything else.

export class RealtimeFormatError extends Error {}

export interface LiveVehicle {
  /** The feed's own ids; '' where it gives none. */
  tripId: string;
  routeId: string;
  /** What riders see on the vehicle, or its id. */
  label: string;
  lat: number;
  lon: number;
  /** Degrees clockwise from north, or null. */
  bearing: number | null;
  /** When it was there, in seconds since 1970; 0 where the feed does not say. */
  timestamp: number;
}

export interface LiveStopTime {
  stopId: string;
  /** Its place in the trip, or -1 where the feed does not say. */
  sequence: number;
  /** When it is now expected, in seconds since 1970; 0 where only a delay is given. */
  time: number;
  /** Seconds late, negative when early; null where only a time is given. */
  delay: number | null;
  /** The vehicle will not stop here. */
  skipped: boolean;
}

export interface LiveTrip {
  tripId: string;
  routeId: string;
  /** The trip will not run. */
  cancelled: boolean;
  /** Seconds late for the whole trip where it gives no times by stop, or null. */
  delay: number | null;
  stops: LiveStopTime[];
}

export interface LiveFeed {
  /** When the feed was made, in seconds since 1970. */
  timestamp: number;
  vehicles: LiveVehicle[];
  trips: LiveTrip[];
}

const decoder = new TextDecoder();

/** A field of a message: its number, its wire type, and where its value is. */
class Reader {
  readonly #bytes: Uint8Array;
  readonly #view: DataView;
  #at: number;
  readonly #end: number;

  constructor(bytes: Uint8Array, start = 0, end = bytes.length) {
    this.#bytes = bytes;
    this.#view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.#at = start;
    this.#end = end;
  }

  get done(): boolean {
    return this.#at >= this.#end;
  }

  /** A varint as a number: exact up to 2^53, which every field read here stays within. Negatives come back as such. */
  varint(): number {
    let low = 0;
    let high = 0;
    let shift = 0;
    for (let i = 0; i < 10; i++) {
      if (this.#at >= this.#end) throw new RealtimeFormatError('The live feed ends in the middle of a number.');
      const byte = this.#bytes[this.#at++] as number;
      if (shift < 28) low |= (byte & 0x7f) << shift;
      else if (shift === 28) {
        low |= (byte & 0x0f) << 28;
        high |= (byte & 0x7f) >> 4;
      } else high |= (byte & 0x7f) << (shift - 32);
      shift += 7;
      if ((byte & 0x80) === 0) {
        // A negative int32 or int64 is ten bytes of two's complement.
        if (high & 0x80000000) return -((~high >>> 0) * 2 ** 32 + (~low >>> 0) + 1);
        return (high >>> 0) * 2 ** 32 + (low >>> 0);
      }
    }
    throw new RealtimeFormatError('The live feed has a number that is too long.');
  }

  tag(): { field: number; wire: number } {
    const key = this.varint();
    return { field: Math.floor(key / 8), wire: key & 7 };
  }

  float(): number {
    const value = this.#view.getFloat32(this.#need(4), true);
    return value;
  }

  /** A length-delimited field, as a reader of its own. */
  sub(): Reader {
    const length = this.varint();
    const start = this.#at;
    this.#at += length;
    if (this.#at > this.#end) throw new RealtimeFormatError('The live feed is cut short.');
    return new Reader(this.#bytes, start, this.#at);
  }

  text(): string {
    const length = this.varint();
    const start = this.#need(length);
    return decoder.decode(this.#bytes.subarray(start, start + length));
  }

  skip(wire: number): void {
    if (wire === 0) this.varint();
    else if (wire === 1) this.#need(8);
    else if (wire === 2) this.#need(this.varint());
    else if (wire === 5) this.#need(4);
    else throw new RealtimeFormatError(`The live feed has a field of an unknown kind (${wire}).`);
  }

  #need(count: number): number {
    const start = this.#at;
    this.#at += count;
    if (this.#at > this.#end) throw new RealtimeFormatError('The live feed is cut short.');
    return start;
  }
}

/** Calls `read` with each field of a message, and skips those it does not read. */
function fields(reader: Reader, read: (field: number, wire: number) => boolean): void {
  while (!reader.done) {
    const { field, wire } = reader.tag();
    if (!read(field, wire)) reader.skip(wire);
  }
}

interface TripDescriptor {
  tripId: string;
  routeId: string;
  cancelled: boolean;
}

/** TripDescriptor.ScheduleRelationship.CANCELED */
const CANCELED = 3;
/** StopTimeUpdate.ScheduleRelationship.SKIPPED */
const SKIPPED = 1;

function tripDescriptor(reader: Reader): TripDescriptor {
  const trip: TripDescriptor = { tripId: '', routeId: '', cancelled: false };
  fields(reader, (field, wire) => {
    if (field === 1 && wire === 2) trip.tripId = reader.text();
    else if (field === 5 && wire === 2) trip.routeId = reader.text();
    else if (field === 4 && wire === 0) trip.cancelled = reader.varint() === CANCELED;
    else return false;
    return true;
  });
  return trip;
}

interface StopTimeEvent {
  time: number;
  delay: number | null;
}

function stopTimeEvent(reader: Reader): StopTimeEvent {
  const event: StopTimeEvent = { time: 0, delay: null };
  fields(reader, (field, wire) => {
    if (field === 1 && wire === 0) event.delay = reader.varint();
    else if (field === 2 && wire === 0) event.time = reader.varint();
    else return false;
    return true;
  });
  return event;
}

function stopTimeUpdate(reader: Reader): LiveStopTime {
  const stop: LiveStopTime = { stopId: '', sequence: -1, time: 0, delay: null, skipped: false };
  const events: { arrival?: StopTimeEvent; departure?: StopTimeEvent } = {};
  fields(reader, (field, wire) => {
    if (field === 1 && wire === 0) stop.sequence = reader.varint();
    else if (field === 2 && wire === 2) events.arrival = stopTimeEvent(reader.sub());
    else if (field === 3 && wire === 2) events.departure = stopTimeEvent(reader.sub());
    else if (field === 4 && wire === 2) stop.stopId = reader.text();
    else if (field === 5 && wire === 0) stop.skipped = reader.varint() === SKIPPED;
    else return false;
    return true;
  });
  // The departure is what a rider waiting there needs; the arrival where it is all there is.
  const event = events.departure ?? events.arrival;
  if (event) {
    stop.time = event.time;
    stop.delay = event.delay;
  }
  return stop;
}

function tripUpdate(reader: Reader): LiveTrip {
  const trip: LiveTrip = { tripId: '', routeId: '', cancelled: false, delay: null, stops: [] };
  fields(reader, (field, wire) => {
    if (field === 1 && wire === 2) Object.assign(trip, tripDescriptor(reader.sub()));
    else if (field === 2 && wire === 2) trip.stops.push(stopTimeUpdate(reader.sub()));
    else if (field === 5 && wire === 0) trip.delay = reader.varint();
    else return false;
    return true;
  });
  return trip;
}

function position(reader: Reader): { lat: number; lon: number; bearing: number | null } {
  const at: { lat: number; lon: number; bearing: number | null } = { lat: Number.NaN, lon: Number.NaN, bearing: null };
  fields(reader, (field, wire) => {
    if (field === 1 && wire === 5) at.lat = reader.float();
    else if (field === 2 && wire === 5) at.lon = reader.float();
    else if (field === 3 && wire === 5) at.bearing = reader.float();
    else return false;
    return true;
  });
  return at;
}

function vehicleDescriptor(reader: Reader): string {
  let id = '';
  let label = '';
  fields(reader, (field, wire) => {
    if (field === 1 && wire === 2) id = reader.text();
    else if (field === 2 && wire === 2) label = reader.text();
    else return false;
    return true;
  });
  return label || id;
}

function vehiclePosition(reader: Reader): LiveVehicle | null {
  const vehicle: LiveVehicle = {
    tripId: '',
    routeId: '',
    label: '',
    lat: Number.NaN,
    lon: Number.NaN,
    bearing: null,
    timestamp: 0,
  };
  fields(reader, (field, wire) => {
    if (field === 1 && wire === 2) {
      const trip = tripDescriptor(reader.sub());
      vehicle.tripId = trip.tripId;
      vehicle.routeId = trip.routeId;
    } else if (field === 2 && wire === 2) Object.assign(vehicle, position(reader.sub()));
    else if (field === 5 && wire === 0) vehicle.timestamp = reader.varint();
    else if (field === 8 && wire === 2) vehicle.label = vehicleDescriptor(reader.sub());
    else return false;
    return true;
  });
  // A vehicle with no place, or at 0,0, is not on the map.
  if (!Number.isFinite(vehicle.lat) || !Number.isFinite(vehicle.lon) || (vehicle.lat === 0 && vehicle.lon === 0)) {
    return null;
  }
  return vehicle;
}

export function readRealtimeFeed(bytes: Uint8Array): LiveFeed {
  const feed: LiveFeed = { timestamp: 0, vehicles: [], trips: [] };
  const reader = new Reader(bytes);
  fields(reader, (field, wire) => {
    if (field === 1 && wire === 2) {
      const header = reader.sub();
      fields(header, (inner, kind) => {
        if (inner !== 3 || kind !== 0) return false;
        feed.timestamp = header.varint();
        return true;
      });
    } else if (field === 2 && wire === 2) {
      const entity = reader.sub();
      let deleted = false;
      let trip: LiveTrip | null = null;
      let vehicle: LiveVehicle | null = null;
      fields(entity, (inner, kind) => {
        if (inner === 2 && kind === 0) deleted = entity.varint() !== 0;
        else if (inner === 3 && kind === 2) trip = tripUpdate(entity.sub());
        else if (inner === 4 && kind === 2) vehicle = vehiclePosition(entity.sub());
        else return false;
        return true;
      });
      if (!deleted && trip) feed.trips.push(trip);
      if (!deleted && vehicle) feed.vehicles.push(vehicle);
    } else return false;
    return true;
  });
  return feed;
}
