import { useLayoutEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  darkQuery,
  oppositeTheme,
  readTheme,
  resolveTheme,
  saveTheme,
} from '../model/theme';

const storage = () => window.localStorage;

export function ThemeToggle() {
  const [preference, setPreference] = useState(() => readTheme(storage));
  const [prefersDark, setPrefersDark] = useState(
    () => window.matchMedia(darkQuery).matches,
  );
  const theme = resolveTheme(preference, prefersDark);
  const nextTheme = oppositeTheme(theme);
  const Icon = nextTheme === 'dark' ? Moon : Sun;

  useLayoutEffect(() => {
    const query = window.matchMedia(darkQuery);
    const update = (event: MediaQueryListEvent) =>
      setPrefersDark(event.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label={
        nextTheme === 'dark'
          ? 'ダークテーマに切り替え'
          : 'ライトテーマに切り替え'
      }
      onClick={() => {
        setPreference(nextTheme);
        saveTheme(storage, nextTheme);
      }}
    >
      <Icon size={19} aria-hidden="true" />
    </button>
  );
}
