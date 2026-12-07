// The fare files of one GTFS feed, read into the shapes the fare table is made from. Files a feed does not have are
// treated as empty.

import type { FareAmounts, FareCategory } from '../domain/fares';
import { csvRows } from './csv';
import type { GtfsFeed } from './gtfsToDay';

export interface FareRule {
  group: string;
  network: string;
  fromArea: string;
  toArea: string;
  product: string;
}

export interface FareProducts {
  nameOf(product: string): string;
  /** What a product costs one kind of rider, or null where it does not say. */
  amount(product: string, category: FareCategory): number | null;
  amounts(product: string): FareAmounts;
}

export interface FareFeedRead {
  currency: string;
  agencies: Map<string, { name: string; fareUrl: string }>;
  routes: Map<string, { agency: string }>;
  networks: Map<string, string>;
  routeNetwork: Map<string, string>;
  rules: FareRule[];
  products: FareProducts;
  /** [stop id, area id] for each stop in a fare area. */
  areaOfStop: [string, string][];
  /** The longest transfer time any rule allows, in seconds; 0 where none says. */
  transferSeconds: number;
}

/** Cards and passes before phones and paper, as the fare most riders pay is the card's. */
const MEDIA_ORDER = [2, 3, 4, 1, 0];

/** The kind of rider a category names, from its name or whether it is the default. */
export function categoryOf(name: string, isDefault: boolean): FareCategory | null {
  if (isDefault) return 'adult';
  if (/youth|child|student|kid/i.test(name)) return 'youth';
  if (/senior|reduced|disabled|rrfp|lift|concession|elderly/i.test(name)) return 'reduced';
  return /adult|regular|full/i.test(name) ? 'adult' : null;
}

export function readFareFeed(feed: GtfsFeed): FareFeedRead | null {
  const rows = (file: string, columns: readonly string[]) => {
    const text = feed.read(file);
    return text === null ? [] : csvRows(text, columns);
  };
  const productRows = rows('fare_products.txt', [
    'fare_product_id',
    'fare_product_name',
    'rider_category_id',
    'fare_media_id',
    'amount',
    'currency',
  ]);
  const legRows = rows('fare_leg_rules.txt', [
    'leg_group_id',
    'network_id',
    'from_area_id',
    'to_area_id',
    'fare_product_id',
  ]);
  if (productRows.length === 0 || legRows.length === 0) return null;

  const categories = new Map<string, FareCategory | null>();
  for (const row of rows('rider_categories.txt', [
    'rider_category_id',
    'rider_category_name',
    'is_default_fare_category',
  ])) {
    categories.set(
      row['rider_category_id'] ?? '',
      categoryOf(row['rider_category_name'] ?? '', row['is_default_fare_category'] === '1'),
    );
  }
  const mediaType = new Map(
    rows('fare_media.txt', ['fare_media_id', 'fare_media_type']).map((row) => [
      row['fare_media_id'] ?? '',
      Number(row['fare_media_type']),
    ]),
  );
  const rank = (media: string) => {
    const at = MEDIA_ORDER.indexOf(mediaType.get(media) ?? -1);
    return at < 0 ? MEDIA_ORDER.length : at;
  };

  // For each product and kind of rider, the amount on the best medium.
  const names = new Map<string, string>();
  const best = new Map<string, { rank: number; amount: number }>();
  let currency = '';
  for (const row of productRows) {
    const id = row['fare_product_id'] ?? '';
    const amount = Number(row['amount']);
    if (!id || !Number.isFinite(amount)) continue;
    if (!names.has(id)) names.set(id, row['fare_product_name'] ?? '');
    currency ||= row['currency'] ?? '';
    const riderId = row['rider_category_id'] ?? '';
    const category = riderId ? (categories.get(riderId) ?? null) : 'adult';
    if (!category) continue;
    const key = `${id}|${category}`;
    const here = rank(row['fare_media_id'] ?? '');
    const known = best.get(key);
    if (!known || here < known.rank) best.set(key, { rank: here, amount });
  }
  const amount = (product: string, category: FareCategory) => best.get(`${product}|${category}`)?.amount ?? null;

  const agencies = new Map(
    rows('agency.txt', ['agency_id', 'agency_name', 'agency_fare_url']).map((row) => [
      row['agency_id'] ?? '',
      { name: row['agency_name'] ?? '', fareUrl: row['agency_fare_url'] ?? '' },
    ]),
  );
  const routes = new Map(
    rows('routes.txt', ['route_id', 'agency_id']).map((row) => [
      row['route_id'] ?? '',
      { agency: row['agency_id'] ?? '' },
    ]),
  );
  const transferSeconds = Math.max(
    0,
    ...rows('fare_transfer_rules.txt', ['duration_limit']).map((row) => Number(row['duration_limit']) || 0),
  );

  return {
    currency: currency || 'USD',
    agencies,
    routes,
    networks: new Map(
      rows('networks.txt', ['network_id', 'network_name']).map((row) => [
        row['network_id'] ?? '',
        row['network_name'] ?? '',
      ]),
    ),
    routeNetwork: new Map(
      rows('route_networks.txt', ['route_id', 'network_id']).map((row) => [
        row['route_id'] ?? '',
        row['network_id'] ?? '',
      ]),
    ),
    rules: legRows.map((row) => ({
      group: row['leg_group_id'] ?? '',
      network: row['network_id'] ?? '',
      fromArea: row['from_area_id'] ?? '',
      toArea: row['to_area_id'] ?? '',
      product: row['fare_product_id'] ?? '',
    })),
    products: {
      nameOf: (product) => names.get(product) ?? '',
      amount,
      amounts: (product) => ({
        adult: amount(product, 'adult'),
        youth: amount(product, 'youth'),
        reduced: amount(product, 'reduced'),
      }),
    },
    areaOfStop: rows('stop_areas.txt', ['area_id', 'stop_id']).map((row): [string, string] => [
      row['stop_id'] ?? '',
      row['area_id'] ?? '',
    ]),
    transferSeconds,
  };
}
