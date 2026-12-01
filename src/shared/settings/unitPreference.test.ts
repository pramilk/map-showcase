import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseUnit } from './testing/chooseUnit';
import { readUnit, UNIT_STORAGE_KEY } from './unitPreference';

describe('unitPreference', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('reads the saved choice', () => {
    expect(readUnit()).toBe('mi');
    chooseUnit('km');
    expect(readUnit()).toBe('km');
  });

  it('copes with nonsense and with blocked storage', () => {
    window.localStorage.setItem(UNIT_STORAGE_KEY, 'furlong');
    expect(readUnit()).toBe('mi');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    chooseUnit('km');
    expect(readUnit()).toBe('km');
  });
});
