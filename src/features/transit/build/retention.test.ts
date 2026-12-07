import { describe, expect, it } from 'vitest';
import { manifestFiles, sameFiles, staleFiles } from './retention';

const manifest = {
  region: 'seattle',
  days: [{ kind: 'weekday', file: 'seattle-weekday-1.bin.gz' }, { file: 'seattle-sunday-1.bin.gz' }],
  fares: { file: 'seattle-fares-1.json' },
  walk: { file: 'seattle-walk-1.bin.gz' },
};

describe('manifestFiles', () => {
  it('lists every file a manifest names', () => {
    expect(manifestFiles(manifest)).toEqual(
      new Set(['seattle-weekday-1.bin.gz', 'seattle-sunday-1.bin.gz', 'seattle-fares-1.json', 'seattle-walk-1.bin.gz']),
    );
  });

  it('reads a manifest with no fares or walks', () => {
    expect(manifestFiles({ days: [{ file: 'a.bin.gz' }] })).toEqual(new Set(['a.bin.gz']));
  });

  it('refuses what is not a manifest, or names a file that is not a plain file name', () => {
    expect(manifestFiles(null)).toBeNull();
    expect(manifestFiles({ days: 'none' })).toBeNull();
    expect(manifestFiles({ days: [{ file: '../secrets' }] })).toBeNull();
    expect(manifestFiles({ days: [{ file: 'a.bin.gz' }], fares: {} })).toBeNull();
  });
});

describe('staleFiles', () => {
  it('keeps what either build to keep names, and gives the rest of the older one', () => {
    const older = new Set(['a', 'b', 'c']);
    expect(staleFiles(older, new Set(['a']), new Set(['b']))).toEqual(['c']);
  });

  it('gives nothing when everything is still named', () => {
    expect(staleFiles(new Set(['a']), new Set(['a']))).toEqual([]);
  });
});

describe('sameFiles', () => {
  it('compares the sets, not the order', () => {
    expect(sameFiles(new Set(['a', 'b']), new Set(['b', 'a']))).toBe(true);
    expect(sameFiles(new Set(['a']), new Set(['a', 'b']))).toBe(false);
  });
});
