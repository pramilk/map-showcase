import { describe, expect, it } from 'vitest';
import { DeliveryDraft } from './DeliveryDraft';

const at = (lat: number) => ({ lat, lon: 0 });

describe('DeliveryDraft', () => {
  it('takes the first place as the start, and has a job once there is a stop', () => {
    const started = new DeliveryDraft().add(at(1));
    expect(started).toMatchObject({ start: at(1), stops: [] });
    expect(started.job()).toBeNull();
    const draft = started.add(at(2), 'Bakery');
    expect(draft.stops).toEqual([{ point: at(2), name: 'Bakery' }]);
    expect(draft.job()?.stops).toEqual([{ point: at(2) }]);
  });

  it('keeps "after" pointing at the same stop when one is removed', () => {
    const draft = [1, 2, 3, 4]
      .reduce((current, lat) => current.add(at(lat)), new DeliveryDraft())
      .updateStop(2, { after: 1 })
      .updateStop(0, { after: 2 });
    expect(draft.removeStop(0).stops.map((stop) => stop.after)).toEqual([undefined, 0]);
    expect(draft.removeStop(1).stops.map((stop) => stop.after)).toEqual([1, undefined]);
  });

  it('holds no more than the limit', () => {
    let draft = new DeliveryDraft(at(0));
    for (let i = 0; i <= DeliveryDraft.MAX_STOPS; i++) draft = draft.add(at(1));
    expect(draft.stops).toHaveLength(DeliveryDraft.MAX_STOPS);
    expect(draft.isFull).toBe(true);
  });

  it('changes the start and the settings', () => {
    const draft = new DeliveryDraft(at(1)).withSettings({ returnToStart: false }).withStart(at(5));
    expect(draft).toMatchObject({ start: at(5), settings: { returnToStart: false, departAt: 540 } });
  });
});
