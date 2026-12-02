import { describe, expect, it, vi } from 'vitest';
import { applyTheme, nextTheme, readTheme, saveTheme } from './themePreference';

const blocked = () => {
  throw new Error('blocked');
};

describe('theme preference', () => {
  it('reads a saved choice and falls back to system', () => {
    expect(readTheme(() => ({ getItem: () => 'dark' }))).toBe('dark');
    expect(readTheme(() => ({ getItem: () => 'purple' }))).toBe('system');
    expect(readTheme(blocked)).toBe('system');
  });

  it('cycles system, light, dark and back', () => {
    expect(nextTheme('system')).toBe('light');
    expect(nextTheme('light')).toBe('dark');
    expect(nextTheme('dark')).toBe('system');
  });

  it('marks the page, and unmarks it for system', () => {
    const root = document.createElement('html');
    applyTheme(root, 'light');
    expect(root.dataset['scheme']).toBe('light');
    applyTheme(root, 'system');
    expect(root.dataset['scheme']).toBeUndefined();
  });

  it('saves a choice, forgets it for system, and tolerates blocked storage', () => {
    const storage = { setItem: vi.fn(), removeItem: vi.fn() };
    saveTheme(() => storage, 'dark');
    saveTheme(() => storage, 'system');
    expect(storage.setItem).toHaveBeenCalledWith('theme', 'dark');
    expect(storage.removeItem).toHaveBeenCalledWith('theme');
    expect(() => saveTheme(blocked, 'dark')).not.toThrow();
  });
});
