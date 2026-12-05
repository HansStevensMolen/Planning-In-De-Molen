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

function detectInitialAppMode(): AppMode {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const appParam = (params.get('app') || params.get('dept') || params.get('mode') || '').toLowerCase();
    if (appParam === 'keuken' || appParam === 'kitchen') return 'keuken';
    if (appParam === 'zaal' || appParam === 'floor' || appParam === 'front') return 'zaal';
  }
  const saved = safeStorage.getItem(APP_MODE_STORAGE_KEY);
  return saved === 'keuken' ? 'keuken' : 'zaal';
}

function detectInitialLang(): AppLanguage {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const langParam = (params.get('lang') || '').toLowerCase();
    if (langParam === 'en' || langParam === 'english') return 'en';
    if (langParam === 'nl' || langParam === 'dutch') return 'nl';
  }
  const saved = safeStorage.getItem(LANG_STORAGE_KEY);
  if (saved === 'en' || saved === 'nl') return saved;
  return 'nl';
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
  }, []);

  const toggleAppMode = useCallback(() => {
    setAppModeState(prev => {
      const next: AppMode = prev === 'zaal' ? 'keuken' : 'zaal';
      safeStorage.setItem(APP_MODE_STORAGE_KEY, next);
      return next;
    });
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
