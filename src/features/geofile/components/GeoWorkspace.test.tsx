import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeGeo } from '../domain/analyzeGeo';
import type { GeoReading } from '../services/GeoAnalyzer';
import { GeoWorkspace } from './GeoWorkspace';

vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

const reader: GeoReading = { analyze: async (request) => analyzeGeo(request) };
const settle = () => act(() => vi.advanceTimersByTimeAsync(600));
const box = () => screen.getByLabelText('GeoJSON, KML, GPX, WKT, CSV or polyline') as HTMLTextAreaElement;

describe('GeoWorkspace', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/geojson-viewer/');
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('reports on typed data, shows a feature and fixes it', async () => {
    render(<GeoWorkspace reader={reader}>heading</GeoWorkspace>);
    await settle();
    fireEvent.change(box(), { target: { value: 'name,lat,lon\nDepot,47.6,-122.3' } });
    await settle();
    expect(screen.getByText('1 feature')).toBeTruthy();
    expect(screen.getByText('No problems')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Depot/ }));
    expect(screen.getByText('name')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /Check & fix/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Swap lat and lon' }));
    await settle();
    expect(screen.getByRole('status').textContent).toContain('left');
    expect(window.location.hash).toContain('swap=1');
  });

  it('loads an example, then clears it', async () => {
    render(<GeoWorkspace reader={reader}>heading</GeoWorkspace>);
    await settle();
    fireEvent.change(screen.getByLabelText('Example to load'), { target: { value: 'flight' } });
    await settle();
    expect(window.location.hash).toBe('#ex=flight');
    // What was loaded whole is folded away until asked for.
    expect(screen.queryByLabelText('GeoJSON, KML, GPX, WKT, CSV or polyline')).toBeNull();
    expect(screen.getByRole('button', { name: 'Change or edit the data' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await settle();
    expect(box().value).toBe('');
    expect(window.location.hash).toBe('');
  });

  it('says why data cannot be read', async () => {
    render(<GeoWorkspace reader={reader}>heading</GeoWorkspace>);
    await settle();
    fireEvent.change(box(), { target: { value: 'hello there' } });
    await settle();
    expect(screen.getByRole('alert').textContent).toContain('Could not recognise');
  });
});
