import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { SharePlan } from './SharePlan';

const at = (lat: number) => ({ lat, lon: -122 });
const draft = new DeliveryDraft(
  at(0),
  Array.from({ length: 12 }, (_, i) => ({ point: at(i + 1) })),
);
const plan = {
  visits: draft.stops.map((_, stop) => ({ stop, arrive: 9 * 3600 })),
  totals: { finish: 10 * 3600 },
} as unknown as DeliveryPlan;

describe('SharePlan', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('sends the Google Maps link of the chosen part', async () => {
    const writeText = vi.fn(async (_text: string) => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<SharePlan draft={draft} plan={plan} />);
    const open = () => screen.getByRole('link', { name: 'Open in Google Maps' }) as HTMLAnchorElement;
    const first = open().href;
    fireEvent.click(screen.getByRole('radio', { name: '10–start' }));
    expect(open().href).not.toBe(first);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Send Google Maps link' })));
    expect(writeText).toHaveBeenCalledWith(open().href);
    expect(screen.getByRole('status').textContent).toBe('Google Maps link copied.');
  });

  it('uses the share sheet where there is one, and says when copying is blocked', async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal('navigator', { share, clipboard: { writeText: vi.fn(() => Promise.reject(new Error('no'))) } });
    render(<SharePlan draft={draft} plan={plan} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Share plan link' })));
    expect(share).toHaveBeenCalledWith({ title: 'Delivery route', url: window.location.href });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy stop list' })));
    expect(screen.getByRole('status').textContent).toBe('Copying is blocked in this browser.');
  });
});
