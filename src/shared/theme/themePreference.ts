export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

/** Also read by the inline script in BaseLayout that applies the theme before the page is painted. */
export const THEME_STORAGE_KEY = 'theme';

export const isTheme = (value: unknown): value is Theme => (THEMES as readonly unknown[]).includes(value);

/** The theme the one theme button changes to: system, then light, then dark, then back to system. */
export function nextTheme(theme: Theme): Theme {
  return THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length] ?? 'system';
}

/** The saved choice, or "system". Storage can be blocked, which is not an error. */
export function readTheme(storage: () => Pick<Storage, 'getItem'>): Theme {
  try {
    const saved = storage().getItem(THEME_STORAGE_KEY);
    return isTheme(saved) ? saved : 'system';
  } catch {
    return 'system';
  }
}

/** "system" removes the attribute, so the stylesheet follows the device. */
export function applyTheme(root: HTMLElement, theme: Theme): void {
  if (theme === 'system') delete root.dataset['scheme'];
  else root.dataset['scheme'] = theme;
}

export function saveTheme(storage: () => Pick<Storage, 'setItem' | 'removeItem'>, theme: Theme): void {
  try {
    if (theme === 'system') storage().removeItem(THEME_STORAGE_KEY);
    else storage().setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The choice still applies to this page.
  }
}
