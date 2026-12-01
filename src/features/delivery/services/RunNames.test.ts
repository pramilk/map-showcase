import { afterEach, describe, expect, it } from 'vitest';
import { DeliveryDraft } from '../domain/DeliveryDraft';
import { RunNames } from './RunNames';

const names = new RunNames();
const draft = new DeliveryDraft().add({ lat: 1, lon: 2 }, 'Depot').add({ lat: 3, lon: 4 }, 'Bakery');

describe('RunNames', () => {
  afterEach(() => window.localStorage.clear());

  it('keeps the names of the current run, and forgets them with it', () => {
    names.write(draft);
    const bare = new DeliveryDraft(draft.start, [{ point: { lat: 3, lon: 4 } }]);
    const named = bare.withNames(names.read());
    expect([named.startName, named.stops[0]?.name]).toEqual(['Depot', 'Bakery']);
    names.write(new DeliveryDraft());
    expect(window.localStorage.getItem('run-names')).toBeNull();
  });

  it('copes with unreadable or blocked storage', () => {
    window.localStorage.setItem('run-names', 'nonsense');
    expect(names.read().size).toBe(0);
    const blocked = new RunNames(() => {
      throw new Error('SecurityError');
    });
    expect(() => blocked.write(draft)).not.toThrow();
  });
});
