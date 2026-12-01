import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeoPath } from './GeoPath';
import { PointList } from './PointList';

const route = new GeoPath().add({ lat: 47.6, lon: -122.3 }).add({ lat: 47.7, lon: -122.4 });

describe('PointList', () => {
  afterEach(cleanup);

  it('shows the address of a point that has one, with its coordinates beneath, and just coordinates otherwise', () => {
    const names = new Map([['47.60000,-122.30000', '1 Main St, Seattle, WA 98101']]);
    render(<PointList route={route} legs={[]} unit="km" names={names} onRemove={vi.fn()} />);
    expect(screen.getByText('1 Main St, Seattle, WA 98101')).toBeTruthy();
    expect(screen.getByText('47.60000, -122.30000')).toBeTruthy();
    expect(screen.getByText('47.70000, -122.40000')).toBeTruthy();
    expect(screen.queryByText('47.70000, -122.40000, ')).toBeNull();
  });

  it('shows only coordinates when no addresses are given', () => {
    render(<PointList route={route} legs={[]} unit="km" onRemove={vi.fn()} />);
    expect(screen.getByText('47.60000, -122.30000')).toBeTruthy();
  });
});
