import { useCallback, useEffect, useState } from 'react';
import type { ThemeMode } from '../types/store';
import { isValidTheme, THEME_STORAGE_KEY } from '../utils/storageValidation';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

function readPinnedTheme(): ThemeMode | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidTheme(saved) ? saved : null;
  } catch {
    return null;
  }
}

function readSystemTheme(): ThemeMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  try {
    return window.matchMedia(DARK_MEDIA_QUERY).matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyPinnedTheme(pinned: ThemeMode | null): void {
  if (typeof document === 'undefined') {
    return;
  }
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (pinned) {
    document.documentElement.setAttribute('data-theme', pinned);
    if (meta) {
      meta.setAttribute('content', pinned);
    }
  } else {
    document.documentElement.removeAttribute('data-theme');
    if (meta) {
      meta.setAttribute('content', 'light dark');
    }
  }
}

export interface UseThemeResult {
  readonly theme: ThemeMode;
  readonly isPinned: boolean;
  readonly setTheme: (next: ThemeMode) => void;
  readonly toggleTheme: () => void;
}

/**
 * Tracks OS appearance until the user toggles explicitly, matching public/theme-init.js.
 */
export function useTheme(): UseThemeResult {
  const [pinned, setPinned] = useState<ThemeMode | null>(readPinnedTheme);
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(readSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    setSystemTheme(mediaQuery.matches ? 'dark' : 'light');

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) {
        return;
      }
      const nextPinned = isValidTheme(event.newValue) ? event.newValue : null;
      setPinned(nextPinned);
      applyPinnedTheme(nextPinned);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    if (pinned) {
      applyPinnedTheme(pinned);
    }
  }, [pinned]);

  const setTheme = useCallback((next: ThemeMode) => {
    if (!isValidTheme(next)) {
      return;
    }
    setPinned(next);
    applyPinnedTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage unavailable; DOM attribute still applies for this session.
    }
  }, []);

  const theme: ThemeMode = pinned ?? systemTheme;

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [setTheme, theme]);

  return {
    theme,
    isPinned: pinned !== null,
    setTheme,
    toggleTheme,
  };
}
