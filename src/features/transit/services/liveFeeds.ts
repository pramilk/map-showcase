// The live feeds of a region, fetched through the site and read in the transit worker. Each is kept for a few seconds,
// so a stop pointed at and a vehicle refresh at once cost one download, and each is read only once.

import { type LiveFeed, readRealtimeFeed } from '../domain/gtfsRealtime';
import { TRANSIT_PATH } from '../domain/transitDay';
import { type LiveKind, livePath, transitRegion } from '../domain/transitRegions';

/** As long as the site keeps them at the edge: asking sooner would only get the same again. */
export const LIVE_KEEP_MS = 15_000;

/** A feed's live data, with the feed's id, to match its ids to the timetable's. */
export interface FeedLive {
  feed: string;
  live: LiveFeed;
}

export type LiveFetch = (path: string) => Promise<ArrayBuffer>;

const browserFetch: LiveFetch = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Live feed: ${response.status}`);
  return response.arrayBuffer();
};

export class LiveFeeds {
  readonly #fetch: LiveFetch;
  readonly #now: () => number;
  readonly #kept = new Map<string, { at: number; feeds: Promise<FeedLive[]> }>();

  constructor(fetchFeed: LiveFetch = browserFetch, now: () => number = Date.now) {
    this.#fetch = fetchFeed;
    this.#now = now;
  }

  /** Every feed of the region that has live data of this kind; a feed that cannot be reached is left out. */
  get(region: string, kind: LiveKind): Promise<FeedLive[]> {
    const key = `${region}/${kind}`;
    const kept = this.#kept.get(key);
    if (kept && this.#now() - kept.at < LIVE_KEEP_MS) return kept.feeds;
    const sources = transitRegion(region)?.feeds.filter((feed) => feed.live) ?? [];
    const feeds = Promise.all(
      sources.map(async (source) => {
        try {
          const bytes = await this.#fetch(`${TRANSIT_PATH}${livePath(region, source.id, kind)}`);
          return [{ feed: source.id, live: readRealtimeFeed(new Uint8Array(bytes)) }];
        } catch {
          return [];
        }
      }),
    ).then((each) => each.flat());
    this.#kept.set(key, { at: this.#now(), feeds });
    return feeds;
  }
}

/** Seconds after midnight now, in a time zone. */
export function secondsNow(timeZone: string, now = Date.now()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(new Date(now));
  const part = (type: string) => Number(parts.find((each) => each.type === type)?.value ?? 0);
  return part('hour') * 3600 + part('minute') * 60 + part('second');
}
