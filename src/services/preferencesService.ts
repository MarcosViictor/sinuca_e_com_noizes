import type { AppPreferences } from '../domain/types';

const PREFS_KEY = 'sinuca_prefs_v1';

export const DEFAULT_PREFERENCES: AppPreferences = {
  zueiraPesada: true,
  buzinaCapote: true,
  contadorExpiracao: false,
  darkMode: false,
};

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      zueiraPesada: parsed.zueiraPesada ?? DEFAULT_PREFERENCES.zueiraPesada,
      buzinaCapote: parsed.buzinaCapote ?? DEFAULT_PREFERENCES.buzinaCapote,
      contadorExpiracao:
        parsed.contadorExpiracao ?? DEFAULT_PREFERENCES.contadorExpiracao,
      darkMode: parsed.darkMode ?? DEFAULT_PREFERENCES.darkMode,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
  applyThemeClass(prefs.darkMode);
}

export function applyThemeClass(darkMode: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', darkMode);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', darkMode ? '#0D121C' : '#0B3D91');
  }
}
