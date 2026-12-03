// The regions the transit tool covers, and the feeds each is built from. Adding a region is adding an entry here,
// after checking the terms of its feeds, then running `npm run build:transit -- <region>`.

export interface TransitFeedSource {
  /** Short and unique within the region; used in file names. */
  id: string;
  /** The GTFS zip, from the agency itself, whose terms were checked. */
  url: string;
  /** The terms page, kept with the source so it is read again before each new build. */
  terms: string;
  /** The agency's GTFS-realtime feeds, whose ids are those of its timetable; served through the site's Worker. */
  live?: Record<LiveKind, string>;
}

/** The two live feeds: where each vehicle is, and when each trip is now due at its stops. */
export type LiveKind = 'vehicles' | 'trips';
export const LIVE_KINDS: readonly LiveKind[] = ['vehicles', 'trips'];

/** Where the site serves a feed's live data from, under TRANSIT_PATH. */
export const livePath = (region: string, feed: string, kind: LiveKind) => `live/${region}/${feed}/${kind}.pb`;

export interface TransitRegion {
  id: string;
  name: string;
  /** Where the map opens: [lon, lat]. */
  centre: [number, number];
  /** An IANA time zone, which live times are told in. */
  timeZone: string;
  feeds: TransitFeedSource[];
  /** Shown under the map, as the feeds' terms ask. */
  credit: string;
  /** Terms the page must link to, as some feeds ask. */
  terms: { label: string; url: string }[];
}

export const TRANSIT_REGIONS: readonly TransitRegion[] = [
  {
    id: 'seattle',
    name: 'Seattle area',
    centre: [-122.3321, 47.6062],
    timeZone: 'America/Los_Angeles',
    feeds: [
      {
        id: 'kcm',
        url: 'https://metro.kingcounty.gov/GTFS/google_transit.zip',
        terms: 'https://kingcounty.gov/en/dept/metro/rider-tools/mobile-and-web-apps',
        live: {
          vehicles: 'https://s3.amazonaws.com/kcm-alerts-realtime-prod/vehiclepositions.pb',
          trips: 'https://s3.amazonaws.com/kcm-alerts-realtime-prod/tripupdates.pb',
        },
      },
      {
        // Link light rail, Sounder and the T Line.
        id: 'st',
        url: 'https://www.soundtransit.org/GTFS-rail/40_gtfs.zip',
        terms:
          'https://www.soundtransit.org/help-contacts/business-information/open-transit-data-otd/transit-data-terms-use',
        // Listed on Sound Transit's open transit data downloads page; the same terms apply.
        live: {
          vehicles: 'https://feeds.sound-transit.continuousgtfs.io/vehicle_positions.pb',
          trips: 'https://feeds.sound-transit.continuousgtfs.io/trip_updates.pb',
        },
      },
    ],
    // King County's terms ask for exactly this legend, prominently shown.
    credit: 'Transit scheduling, geographic, and real-time data provided by permission of King County',
    // Sound Transit's terms must be given to everyone who receives its data.
    terms: [
      {
        label: 'Sound Transit data terms',
        url: 'https://www.soundtransit.org/help-contacts/business-information/open-transit-data-otd/transit-data-terms-use',
      },
    ],
  },
];

export const transitRegion = (id: string) => TRANSIT_REGIONS.find((region) => region.id === id);
