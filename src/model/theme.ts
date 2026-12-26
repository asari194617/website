export type Theme = 'light' | 'dark';

export const themeKey = 'asari-theme';
export const darkQuery = '(prefers-color-scheme: dark)';

type BrowserStorage = () => Pick<Storage, 'getItem' | 'setItem'>;

export function readTheme(storage: BrowserStorage): Theme | null {
  try {
    const saved = storage().getItem(themeKey);
    return saved === 'dark' || saved === 'light' ? saved : null;
  } catch {
    return null;
  }
}

export function saveTheme(storage: BrowserStorage, theme: Theme) {
  try {
    storage().setItem(themeKey, theme);
  } catch {
    // An explicit preference can still be used for this visit.
  }
}

export function resolveTheme(
  preference: Theme | null,
  prefersDark: boolean,
): Theme {
  return preference ?? (prefersDark ? 'dark' : 'light');
}

export function oppositeTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}
