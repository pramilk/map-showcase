import { describe, expect, it } from 'vitest';
import { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { deliveryOverlay, legPopup } from './deliveryMap';

const start = { lat: 0, lon: 0 };
const stop = { lat: 0, lon: 0.01 };
const draft = new DeliveryDraft(start, [{ point: stop, name: 'Depot' }]);
const plan = {
  visits: [{ stop: 0, arrive: 9 * 3600 + 120 }],
  legs: [
    { line: [start, stop], metres: 1609.344, seconds: 120 },
    { line: [stop, { lat: 0.02, lon: 0.01 }], metres: 1000, seconds: 60 },
  ],
} as unknown as DeliveryPlan;

describe('delivery map', () => {
  it('draws pins labelled for the start and stops, and the legs once planned', () => {
    const badges = (overlayPlan: DeliveryPlan | null) =>
      deliveryOverlay(draft, overlayPlan).data.features.map((feature) => feature.properties?.['badge'] ?? 'line');
    expect(badges(null)).toEqual(['badge-S', 'badge-1']);
    expect(badges(plan)).toEqual(['line', 'line', 'badge-S', 'badge-1']);
    expect(deliveryOverlay(draft.withStart(null), null).data.features).toHaveLength(1);
    const flagged = deliveryOverlay(draft.updateStops([0], { priority: true }), null).data.features;
    expect(flagged.at(-1)?.properties?.['badge']).toBe('badge-1*');
  });

  it('describes the leg pointed at', () => {
    expect(legPopup(draft, plan, { lat: 0, lon: 0.005 }, 'mi')).toMatchObject({
      title: 'To 1. Depot',
      rows: [
        ['Distance', '1.000 mi'],
        ['Drive', '2 min'],
        ['Arrive', '9:02 AM'],
      ],
    });
    expect(legPopup(draft, plan, { lat: 0.019, lon: 0.01 }, 'km')?.title).toBe('Back to the start');
    expect(legPopup(draft, { ...plan, legs: [] }, start, 'km')).toBeNull();
  });
});
