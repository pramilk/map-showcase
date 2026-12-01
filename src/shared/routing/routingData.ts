/** The US routing graph, built by Topaz. A pinned version: a new build gets a new name. */
export const ROUTING_ARCHIVE = 'us_routing_v5.2026-10-06.pmtiles';
/** Where the site serves archives from. */
export const ARCHIVE_PATH = '/data/';

/** The routing archive's address on the site the page came from. */
export const routingArchiveUrl = (): string =>
  new URL(`${ARCHIVE_PATH}${ROUTING_ARCHIVE}`, window.location.origin).href;
