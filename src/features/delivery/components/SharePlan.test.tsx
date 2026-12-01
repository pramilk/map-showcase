import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const press = (name: string) => act(async () => fireEvent.click(screen.getByRole('button', { name })));

describe('SharePlan', () => {
  beforeEach(() => {
    // jsdom has the element but not its methods.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('opens one window with every option, and closes it', async () => {
    const writeText = vi.fn(async (_text: string) => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<SharePlan draft={draft} plan={plan} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    await press('Share route');
    expect(screen.getByRole('dialog')).toBeTruthy();

    const second = screen.getByRole('link', { name: 'Open part 2 in Google Maps' }) as HTMLAnchorElement;
    await press('Send Google Maps link, part 2');
    expect(writeText).toHaveBeenCalledWith(second.href);
    expect(screen.getByRole('status').textContent).toBe('Google Maps link copied.');
    expect(screen.getByText('From stop 10 to start')).toBeTruthy();

    await press('Close');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('uses the share sheet where there is one, and says when copying is blocked', async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal('navigator', { share, clipboard: { writeText: vi.fn(() => Promise.reject(new Error('no'))) } });
    render(<SharePlan draft={draft} plan={plan} />);
    await press('Share route');
    await press('Send plan link');
    expect(share).toHaveBeenCalledWith({ title: 'Delivery route', url: window.location.href });
    await press('Copy stop list');
    expect(screen.getByRole('status').textContent).toBe('Copying is blocked in this browser.');
  });
});
