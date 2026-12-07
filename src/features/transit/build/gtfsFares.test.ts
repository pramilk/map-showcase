import { describe, expect, it } from 'vitest';
import { buildFares } from './gtfsFares';

const feed = (files: Record<string, string>) => ({ id: 'f', read: (name: string) => files[name] ?? null });
const lines = (...rows: string[]) => `${rows.join('\n')}\n`;

const FILES = {
  'agency.txt': lines('agency_id,agency_name,agency_fare_url', '1,City Bus,https://city.test/fares'),
  'routes.txt': lines('route_id,agency_id', 'B1,1', 'T1,1', 'R1,1', 'X1,1'),
  'rider_categories.txt': lines(
    'rider_category_id,rider_category_name,is_default_fare_category',
    'Adult,Adult,1',
    'Youth,Youth,0',
    'Senior,Senior,0',
  ),
  'fare_media.txt': lines('fare_media_id,fare_media_type', 'Cash,0', 'Card,2'),
  'fare_products.txt': lines(
    'fare_product_id,fare_product_name,rider_category_id,fare_media_id,amount,currency',
    'Bus,Single Ride,Adult,Cash,3.50,USD',
    'Bus,Single Ride,Adult,Card,3.00,USD',
    'Bus,Single Ride,Youth,Card,0.00,USD',
    'Bus,Single Ride,Senior,Card,1.00,USD',
    'Tram,Tram,Adult,Card,2.00,USD',
    'Rail,Rail,Adult,Card,3.00,USD',
    'Rail,Rail,Adult,Card,3.00,USD',
  ),
  'networks.txt': lines('network_id,network_name', 'tram,Tram', 'rail,Commuter Rail'),
  'route_networks.txt': lines('network_id,route_id', 'tram,T1', 'rail,R1'),
  'stop_areas.txt': lines('area_id,stop_id', 'N,s1', 'S,s2'),
  'fare_leg_rules.txt': lines(
    'leg_group_id,network_id,from_area_id,to_area_id,fare_product_id',
    'bus,,,,Bus',
    'tram,tram,,,Tram',
    'rail_ns,rail,N,S,Rail',
  ),
  'fare_transfer_rules.txt': lines('from_leg_group_id,to_leg_group_id,duration_limit', 'bus,bus,5400'),
};

describe('reading fares from a feed', () => {
  const table = buildFares([feed(FILES)]);

  it('prices a route by its network, or by the rule for no network, for each kind of rider', () => {
    expect(table?.routes['f:B1']).toEqual({ adult: 3, youth: 0, reduced: 1 });
    expect(table?.routes['f:T1']).toMatchObject({ adult: 2, youth: null, reduced: null });
  });

  it('takes the amount on a card before cash', () => {
    expect(table?.routes['f:B1']?.adult).toBe(3);
  });

  it('keeps fares that depend on the stops as a table between zones', () => {
    expect(table?.routes['f:R1']).toMatchObject({ adult: null, zones: 'f:rail' });
    expect(table?.pairs['f:rail|N|S']).toBe(3);
    expect(table?.zoneOf).toEqual({ 'f:s1': 'N', 'f:s2': 'S' });
  });

  it('leaves out a route it cannot price, lists services once, and reads the transfer time and fare links', () => {
    expect(table?.routes['f:X1']).toBeDefined();
    expect(table?.services.map((service) => service.name)).toEqual(['City Bus buses', 'Tram', 'Commuter Rail']);
    expect(table?.services[2]?.adultRange).toEqual([3, 3]);
    expect(table?.transferMinutes).toBe(90);
    expect(table?.currency).toBe('USD');
    expect(table?.links).toEqual([{ name: 'City Bus', url: 'https://city.test/fares' }]);
  });

  it('gives nothing for a feed that has no fare files', () => {
    expect(buildFares([feed({ 'agency.txt': 'agency_id,agency_name\n1,A\n' })])).toBeNull();
  });
});
