import { afterEach, describe, expect, it } from 'vitest';
import { BrowserPlaceRepository } from './BrowserPlaceRepository';

const repository = new BrowserPlaceRepository();
const bakery = { name: 'Bakery', point: { lat: 47.6, lon: -122.3 } };

describe('BrowserPlaceRepository', () => {
  afterEach(() => window.localStorage.clear());

  it('keeps places between visits, one per position', async () => {
    expect(await repository.list()).toEqual([]);
    await repository.save([bakery, { name: 'Cafe', point: { lat: 47.7, lon: -122.4 } }]);
    await repository.save([{ ...bakery, name: 'Corner bakery' }]);
    expect((await new BrowserPlaceRepository().list()).map((place) => place.name)).toEqual(['Corner bakery', 'Cafe']);
  });

  it('remembers which were a priority', async () => {
    await repository.save([{ ...bakery, priority: true }]);
    expect((await repository.list())[0]?.priority).toBe(true);
    await repository.save([bakery]);
    expect((await repository.list())[0]?.priority).toBeUndefined();
  });

  it('lets them be deleted, one or all', async () => {
    const [first] = await repository.save([bakery, { name: 'Cafe', point: { lat: 47.7, lon: -122.4 } }]);
    expect(await repository.remove(first?.id ?? '')).toHaveLength(1);
    expect(await repository.clear()).toEqual([]);
    expect(window.localStorage.getItem('saved-places')).toBeNull();
  });

  it('ignores what it cannot read, and says when it cannot save', async () => {
    window.localStorage.setItem('saved-places', '[{"name":1,"lat":0,"lon":0},{"name":"ok","lat":95,"lon":0},null]');
    expect(await repository.list()).toEqual([]);
    window.localStorage.setItem('saved-places', 'not json');
    expect(await repository.list()).toEqual([]);
    const blocked = new BrowserPlaceRepository(() => {
      throw new Error('SecurityError');
    });
    expect(await blocked.list()).toEqual([]);
    await expect(blocked.save([bakery])).rejects.toThrow('not letting');
  });
});
