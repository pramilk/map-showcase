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
    expect(draft.add(at(3), 'Urgent', true).stops.at(-1)).toMatchObject({ priority: true });
  });

  it('keeps "after" pointing at the same stop when one is removed', () => {
    const draft = [1, 2, 3, 4]
      .reduce((current, lat) => current.add(at(lat)), new DeliveryDraft())
      .updateStops([2], { after: 1 })
      .updateStops([0], { after: 2 });
    expect(draft.removeStop(0).stops.map((stop) => stop.after)).toEqual([undefined, 0]);
    expect(draft.removeStop(1).stops.map((stop) => stop.after)).toEqual([1, undefined]);
  });

  it('holds no more than the limit', () => {
    let draft = new DeliveryDraft(at(0));
    for (let i = 0; i <= DeliveryDraft.MAX_STOPS; i++) draft = draft.add(at(1));
    expect(draft.stops).toHaveLength(DeliveryDraft.MAX_STOPS);
    expect(draft.isFull).toBe(true);
  });

  it('clears the options of one stop or all, keeping places and names', () => {
    const draft = new DeliveryDraft(at(0), [
      { point: at(1), name: 'A', priority: true, to: 600 },
      { point: at(2), place: 'last' },
    ]);
    expect(draft.clearOptions([0]).stops).toEqual([
      { point: at(1), name: 'A' },
      { point: at(2), place: 'last' },
    ]);
    expect(draft.clearOptions().stops).toEqual([{ point: at(1), name: 'A' }, { point: at(2) }]);
  });

  it('gives several stops the same option at once', () => {
    const draft = new DeliveryDraft(at(0), [{ point: at(1) }, { point: at(2) }, { point: at(3) }]);
    expect(draft.updateStops([0, 2], { priority: true }).stops.map((stop) => stop.priority)).toEqual([
      true,
      undefined,
      true,
    ]);
  });

  it('arranges stops by hand, keeping "after" on the same stop', () => {
    const draft = new DeliveryDraft(at(0), [{ point: at(1) }, { point: at(2), after: 0 }, { point: at(3) }]);
    const arranged = draft.arrange([1, 2, 0]);
    expect(arranged.stops.map((stop) => [stop.point.lat, stop.after])).toEqual([
      [2, 2],
      [3, undefined],
      [1, undefined],
    ]);
    expect(arranged.settings.keepOrder).toBe(true);
  });

  it('keeps the name of the start through changes, and drops it with the start', () => {
    const draft = new DeliveryDraft().add(at(1), '1 Main St').add(at(2)).withSettings({ returnToStart: false });
    expect(draft.startName).toBe('1 Main St');
    expect(draft.withStart(at(5)).startName).toBe('1 Main St');
    expect(draft.withStart(null).startName).toBeUndefined();
  });

  it('names the start, as a found address does', () => {
    const draft = new DeliveryDraft(at(1)).withStartName('400 Broad St, Seattle, WA 98109');
    expect(draft.startName).toBe('400 Broad St, Seattle, WA 98109');
    expect(draft.start).toEqual(at(1));
  });

  it('changes the start and the settings', () => {
    const draft = new DeliveryDraft(at(1)).withSettings({ returnToStart: false }).withStart(at(5));
    expect(draft).toMatchObject({ start: at(5), settings: { returnToStart: false, departAt: 540 } });
  });
});
