import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AppLanguage, AppMode } from '../utils/i18n';
import { safeStorage } from '../utils/safeStorage';

const LANG_STORAGE_KEY = 'in_de_molen_lang';
const APP_MODE_STORAGE_KEY = 'in_de_molen_app_mode';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (nl: string, en: string) => string;
  appMode: AppMode;
  setAppMode: (mode: AppMode) => void;
  toggleAppMode: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'nl',
  setLang: () => {},
  toggleLang: () => {},
  t: (nl) => nl,
  appMode: 'zaal',
  setAppMode: () => {},
  toggleAppMode: () => {}
});

function parseAppModeFromUrl(): AppMode | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const rawParam = (params.get('app') || params.get('dept') || params.get('mode') || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (rawParam === 'keuken' || rawParam === 'kitchen') return 'keuken';
  if (rawParam === 'zaal' || rawParam === 'floor' || rawParam === 'front') return 'zaal';

  const pathname = (window.location.pathname || '').toLowerCase();
  const hash = (window.location.hash || '').toLowerCase();
  if (/^\/(keuken|kitchen)(\/|$)/.test(pathname) || hash === '#keuken' || hash === '#kitchen') {
    return 'keuken';
  }
  if (/^\/(zaal|floor)(\/|$)/.test(pathname) || hash === '#zaal' || hash === '#floor') {
    return 'zaal';
  }
  return null;
}

function parseLangFromUrl(): AppLanguage | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const langParam = (params.get('lang') || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (langParam === 'en' || langParam === 'english') return 'en';
  if (langParam === 'nl' || langParam === 'dutch') return 'nl';
  return null;
}

function detectInitialAppMode(): AppMode {
  const fromUrl = parseAppModeFromUrl();
  if (fromUrl) {
    safeStorage.setItem(APP_MODE_STORAGE_KEY, fromUrl);
    return fromUrl;
  }
  const saved = safeStorage.getItem(APP_MODE_STORAGE_KEY);
  return saved === 'keuken' ? 'keuken' : 'zaal';
}

function detectInitialLang(): AppLanguage {
  const fromUrl = parseLangFromUrl();
  if (fromUrl) {
    safeStorage.setItem(LANG_STORAGE_KEY, fromUrl);
    return fromUrl;
  }
  const initialMode = detectInitialAppMode();
  if (initialMode === 'keuken') {
    return 'en';
  }
  const saved = safeStorage.getItem(LANG_STORAGE_KEY);
  if (saved === 'en' || saved === 'nl') return saved;
  return 'nl';
}

function syncAppModeToUrl(mode: AppMode) {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    if (mode === 'keuken') {
      url.searchParams.set('app', 'keuken');
    } else {
      url.searchParams.delete('app');
      url.searchParams.delete('dept');
      url.searchParams.delete('mode');
      if (/^\/(keuken|kitchen)\/?$/i.test(url.pathname)) {
        url.pathname = '/';
      }
      if (url.hash.toLowerCase() === '#keuken' || url.hash.toLowerCase() === '#kitchen') {
        url.hash = '';
      }
    }
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // ignore history API errors in sandboxed iframes
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(detectInitialLang);
  const [appMode, setAppModeState] = useState<AppMode>(detectInitialAppMode);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    safeStorage.setItem(LANG_STORAGE_KEY, next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState(prev => {
      const next: AppLanguage = prev === 'nl' ? 'en' : 'nl';
      safeStorage.setItem(LANG_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const setAppMode = useCallback((next: AppMode) => {
    setAppModeState(next);
    safeStorage.setItem(APP_MODE_STORAGE_KEY, next);
    syncAppModeToUrl(next);
  }, []);

  const toggleAppMode = useCallback(() => {
    setAppModeState(prev => {
      const next: AppMode = prev === 'zaal' ? 'keuken' : 'zaal';
      safeStorage.setItem(APP_MODE_STORAGE_KEY, next);
      syncAppModeToUrl(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleLocationChange = () => {
      const urlMode = parseAppModeFromUrl();
      if (urlMode) {
        setAppModeState(urlMode);
        safeStorage.setItem(APP_MODE_STORAGE_KEY, urlMode);
      }
      const urlLang = parseLangFromUrl();
      if (urlLang) {
        setLangState(urlLang);
        safeStorage.setItem(LANG_STORAGE_KEY, urlLang);
      } else if (urlMode === 'keuken') {
        setLangState('en');
      }
    };
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const t = useCallback((nl: string, en: string) => (lang === 'en' ? en : nl), [lang]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        appMode,
        setAppMode,
        toggleAppMode
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
