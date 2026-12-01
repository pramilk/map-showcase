import { describe, expect, it } from 'vitest';
import { DeliveryDraft } from './DeliveryDraft';
import { DEFAULT_SETTINGS } from './DeliverySettings';
import { decodeDraft, encodeDraft } from './draftParams';

const read = (fragment: string) => decodeDraft(new URLSearchParams(fragment));

describe('draft in the address', () => {
  it('recreates every rule and setting, and leaves names out', () => {
    const draft = new DeliveryDraft(
      { lat: 47.6, lon: -122.3 },
      [
        { point: { lat: 47.61, lon: -122.31 }, name: '12 Private Road', priority: true, place: 'first' },
        { point: { lat: 47.62, lon: -122.32 }, place: 2, after: 0, from: 540, serviceMinutes: 0 },
        { point: { lat: 47.63, lon: -122.33 }, place: 'last', to: 720 },
      ],
      { departAt: 480, serviceMinutes: 3, returnToStart: false, shiftEndsAt: 1020 },
    );
    const fragment = encodeDraft(draft).join('&');
    expect(fragment).not.toContain('Private');
    const again = read(fragment);
    expect(again.settings).toEqual(draft.settings);
    expect(again.start).toEqual(draft.start);
    expect(again.stops).toEqual(draft.stops.map(({ name: _, ...stop }) => stop));
  });

  it('keeps a hand-set order', () => {
    expect(read('own=1').settings.keepOrder).toBe(true);
    expect(encodeDraft(new DeliveryDraft(null, [], { ...DEFAULT_SETTINGS, keepOrder: true }))).toEqual(['own=1']);
  });

  it('writes nothing for an empty run with default settings', () => {
    expect(encodeDraft(new DeliveryDraft())).toEqual([]);
    expect(read('')).toMatchObject({ start: null, stops: [], settings: DEFAULT_SETTINGS });
  });

  it('ignores what does not make sense', () => {
    const draft = read('from=north&stops=1,2,a:1,a:9,n:0,w:x-9999,t:-1,zz;bad;3,4&dep=2000&svc=x');
    expect(draft.start).toBeNull();
    expect(draft.settings).toEqual(DEFAULT_SETTINGS);
    expect(draft.stops).toEqual([{ point: { lat: 1, lon: 2 } }, { point: { lat: 3, lon: 4 } }]);
  });
});
