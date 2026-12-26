import { describe, expect, it, vi } from 'vitest';
import {
  oppositeTheme,
  readTheme,
  resolveTheme,
  saveTheme,
  themeKey,
} from '../../src/model/theme';

const unavailable = () => {
  throw new DOMException('Storage unavailable', 'SecurityError');
};

describe('theme preferences', () => {
  it.each(['light', 'dark'] as const)(
    'reads the explicit %s preference',
    (theme) => {
      expect(
        readTheme(() => ({ getItem: () => theme, setItem: vi.fn() })),
      ).toBe(theme);
    },
  );

  it('ignores invalid values and handles blocked storage', () => {
    expect(
      readTheme(() => ({ getItem: () => 'invalid', setItem: vi.fn() })),
    ).toBeNull();
    expect(readTheme(unavailable)).toBeNull();
    expect(() => saveTheme(unavailable, 'dark')).not.toThrow();
  });

  it('writes preferences and favors them over the system setting', () => {
    const setItem = vi.fn();
    saveTheme(() => ({ getItem: () => null, setItem }), 'light');
    expect(setItem).toHaveBeenCalledWith(themeKey, 'light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
    expect(oppositeTheme('dark')).toBe('light');
    expect(oppositeTheme('light')).toBe('dark');
  });
});
