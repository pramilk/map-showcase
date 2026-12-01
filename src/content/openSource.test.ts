import { describe, expect, it } from 'vitest';
import { dependencies } from '../../package.json';
import { SOFTWARE } from './openSource';

describe('open source credits', () => {
  it('lists every runtime dependency', () => {
    const credited = new Set(SOFTWARE.flatMap((credit) => credit.packages));
    expect(Object.keys(dependencies).filter((name) => !credited.has(name))).toEqual([]);
  });
});
