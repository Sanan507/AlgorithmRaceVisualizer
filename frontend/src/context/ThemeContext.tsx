import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeMode = 'dark' | 'light';
export type AccessibilityMode = 'default' | 'deuteranopia' | 'protanopia' | 'high-contrast';

export interface ThemeContextValue {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  accessibilityMode: AccessibilityMode;
  setAccessibilityMode: (mode: AccessibilityMode) => void;
  reducedMotion: boolean;
  setReducedMotion: (value: boolean) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY_THEME = 'algorace_theme_mode';
const STORAGE_KEY_ACCESSIBILITY = 'algorace_accessibility_mode';
const STORAGE_KEY_REDUCED_MOTION = 'algorace_reduced_motion';

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: 'dark',
  setThemeMode: () => {},
  accessibilityMode: 'default',
  setAccessibilityMode: () => {},
  reducedMotion: false,
  setReducedMotion: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === 'light' || saved === 'dark') return saved;
    // Check old key for seamless migration
    const oldSaved = localStorage.getItem('algorace_dark_mode');
    if (oldSaved !== null) {
      try {
        return JSON.parse(oldSaved) ? 'dark' : 'light';
      } catch {
        // ignore
      }
    }
    return 'dark';
  });

  const [accessibilityMode, setAccessibilityModeState] = useState<AccessibilityMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_ACCESSIBILITY);
    if (saved === 'deuteranopia' || saved === 'protanopia' || saved === 'high-contrast') {
      return saved;
    }
    return 'default';
  });

  const [reducedMotion, setReducedMotionState] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEY_REDUCED_MOTION) === 'true';
  });

  useEffect(() => {
    const resolvedScheme = accessibilityMode === 'high-contrast' ? 'dark' : themeMode;
    document.documentElement.setAttribute('data-theme', themeMode);
    document.documentElement.dataset.theme = themeMode;
    document.documentElement.setAttribute('data-accessibility', accessibilityMode);
    document.documentElement.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false');

    const schemeMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (schemeMeta) {
      schemeMeta.content = resolvedScheme;
    }

    const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.content =
        accessibilityMode === 'high-contrast'
          ? '#000000'
          : resolvedScheme === 'light'
            ? '#f4f6fb'
            : '#07080e';
    }

    try {
      localStorage.setItem(STORAGE_KEY_THEME, themeMode);
      localStorage.setItem(STORAGE_KEY_ACCESSIBILITY, accessibilityMode);
      localStorage.setItem(STORAGE_KEY_REDUCED_MOTION, String(reducedMotion));
    } catch {
      // ignore storage write errors
    }
  }, [themeMode, accessibilityMode, reducedMotion]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY_THEME && (event.newValue === 'light' || event.newValue === 'dark')) {
        setThemeModeState(event.newValue);
      } else if (
        event.key === STORAGE_KEY_ACCESSIBILITY &&
        (event.newValue === 'default' ||
          event.newValue === 'deuteranopia' ||
          event.newValue === 'protanopia' ||
          event.newValue === 'high-contrast')
      ) {
        setAccessibilityModeState(event.newValue);
      } else if (event.key === STORAGE_KEY_REDUCED_MOTION) {
        setReducedMotionState(event.newValue === 'true');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
  };

  const setAccessibilityMode = (mode: AccessibilityMode) => {
    setAccessibilityModeState(mode);
  };

  const setReducedMotion = (value: boolean) => {
    setReducedMotionState(value);
  };

  const toggleTheme = () => {
    setThemeModeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        setThemeMode,
        accessibilityMode,
        setAccessibilityMode,
        reducedMotion,
        setReducedMotion,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
