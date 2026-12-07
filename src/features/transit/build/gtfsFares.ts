// Reads what rides cost from the fare files of GTFS feeds (the "Fares v2" files: fare_products, fare_leg_rules,
// networks, route_networks, rider_categories, fare_media and areas). A route's fare is that of the leg rule for its
// network, or the rule for no network when it has none. Where a rule names areas, the fare depends on the stops, and
// the table keeps the fare between each pair of areas.
//
// Feeds differ in how they say who pays what, so this reads what is common:
//   - a product with a rider category (Adult, Youth, Senior) gives each kind of rider its own amount;
//   - a product without one is the adult fare, a cheaper rule for the same network is the reduced fare, and a rule
//     for every network whose product is named "youth" is the youth fare.
// A route the feed does not price is left out of the table, and a trip using it is priced without it.

import type { FareAmounts, FareService, FareTable } from '../domain/fares';
import { type FareFeedRead, readFareFeed } from './fareFeed';
import type { GtfsFeed } from './gtfsToDay';

/** Credit for a transfer lasts this long where a feed does not say. */
const DEFAULT_TRANSFER_MINUTES = 120;

const none = (): FareAmounts => ({ adult: null, youth: null, reduced: null });

/** A fare table for a region's feeds, or null when none of them says what rides cost. */
export function buildFares(feeds: readonly GtfsFeed[]): FareTable | null {
  const table: FareTable = {
    currency: '',
    transferMinutes: DEFAULT_TRANSFER_MINUTES,
    routes: {},
    pairs: {},
    zoneOf: {},
    services: [],
    links: [],
  };
  const services = new Map<string, FareService>();
  for (const feed of feeds) {
    const read = readFareFeed(feed);
    if (!read) continue;
    addFeed(table, services, feed.id, read);
  }
  table.services = [...services.values()];
  return Object.keys(table.routes).length > 0 ? table : null;
}

function addFeed(table: FareTable, services: Map<string, FareService>, feedId: string, read: FareFeedRead): void {
  const { agencies, routes, networks, routeNetwork, rules, products, areaOfStop, transferSeconds } = read;
  table.currency ||= read.currency;
  if (transferSeconds > 0) table.transferMinutes = Math.round(transferSeconds / 60);
  for (const agency of agencies.values()) {
    if (agency.fareUrl && !table.links.some((link) => link.url === agency.fareUrl)) {
      table.links.push({ name: agency.name, url: agency.fareUrl });
    }
  }

  const flat = rules.filter((rule) => !rule.fromArea && !rule.toArea);
  const zoned = rules.filter((rule) => rule.fromArea && rule.toArea);
  // What every network's riders of this kind pay: youth fares are often one rule for all.
  const youthEverywhere = flat.find((rule) => !rule.network && /youth/i.test(products.nameOf(rule.product)));

  for (const [routeId, route] of routes) {
    const network = routeNetwork.get(routeId) ?? '';
    const own = flat.filter((rule) => rule.network === network && !/youth/i.test(products.nameOf(rule.product)));
    const zonedHere = zoned.filter((rule) => rule.network === network && network !== '');
    const amounts = none();
    let zones: string | undefined;

    if (zonedHere.length > 0) {
      zones = `${feedId}:${network}`;
      for (const rule of zonedHere) {
        const amount = products.amount(rule.product, 'adult');
        if (amount === null) continue;
        table.pairs[`${zones}|${rule.fromArea}|${rule.toArea}`] = amount;
      }
    }
    // The rules for this network, the dearest first: it is the full fare, and a cheaper one a reduced fare. Where the
    // adult fare depends on the stops, the one rule that has no areas is for riders who pay less.
    const priced = own
      .map((rule) => ({ rule, amounts: products.amounts(rule.product) }))
      .filter(({ amounts: each }) => each.adult !== null)
      .sort((a, b) => (b.amounts.adult ?? 0) - (a.amounts.adult ?? 0));
    const [full, ...cheaper] = priced;
    if (zones) {
      amounts.reduced = priced.at(-1)?.amounts.adult ?? null;
    } else if (full) {
      amounts.adult = full.amounts.adult;
      amounts.youth = full.amounts.youth;
      amounts.reduced = full.amounts.reduced;
      const lowest = cheaper.at(-1)?.amounts.adult ?? null;
      if (amounts.reduced === null && lowest !== null && lowest < (amounts.adult ?? 0)) amounts.reduced = lowest;
    }
    if (amounts.youth === null && youthEverywhere) amounts.youth = products.amount(youthEverywhere.product, 'adult');
    if (!zones && amounts.adult === null) continue;

    table.routes[routeId.includes(':') ? routeId : `${feedId}:${routeId}`] = zones ? { ...amounts, zones } : amounts;
    if (zones) {
      for (const [stop, area] of areaOfStop) table.zoneOf[`${feedId}:${stop}`] = area;
    }
    // Listed once for each service: its network's name, or its agency's where it has none.
    const agencyName = agencies.get(route.agency)?.name ?? '';
    const name = network ? (networks.get(network) ?? network) : `${agencyName} buses`;
    const known = services.get(name);
    if (!known || zones) {
      const service: FareService = { name, fare: amounts };
      if (zones) {
        const fares = Object.entries(table.pairs)
          .filter(([key]) => key.startsWith(`${zones}|`))
          .map(([, amount]) => amount);
        if (fares.length > 0) service.adultRange = [Math.min(...fares), Math.max(...fares)];
      }
      services.set(name, service);
    }
  }
}
