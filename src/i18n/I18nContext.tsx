import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { tr, TranslationDictionary } from './locales/tr';
import { en } from './locales/en';

export type SupportedLanguage = 'tr' | 'en';

export interface I18nContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const LOCAL_STORAGE_KEY = 'bulutbot_language';

const dictionaries: Record<SupportedLanguage, TranslationDictionary> = {
  tr,
  en
};

/**
 * Resolves a nested value from a dictionary using dot notation (e.g. 'sidebar.botsCount').
 * Protected against prototype pollution attacks.
 */
export function getNestedValue(obj: any, path: string): string | undefined {
  if (!obj || !path || typeof obj !== 'object') return undefined;
  const parts = path.split('.');
  let current: any = obj;
  for (const part of parts) {
    if (part === '__proto__' || part === 'prototype' || part === 'constructor') {
      return undefined;
    }
    if (current && typeof current === 'object' && Object.prototype.hasOwnProperty.call(current, part)) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export const resolveNestedKey = getNestedValue;

/**
 * Replaces placeholders like {count} or {{count}} with provided parameter values.
 */
export function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params || !template || Object.keys(params).length === 0) return template;
  return template.replace(/\{\{?(\w+)\}?\}/g, (match, key) => {
    if (key in params) {
      const val = params[key];
      return val !== undefined && val !== null ? String(val) : '';
    }
    return match;
  });
}

/**
 * Standalone translation function that can be used inside or outside React components.
 */
export function getTranslation(
  lang: SupportedLanguage,
  key: string,
  params?: Record<string, string | number>
): string {
  const dict = dictionaries[lang] || dictionaries.tr;
  let text = getNestedValue(dict, key);

  // Fallback to alternative dictionary if key not found
  if (text === undefined) {
    const fallbackDict = lang === 'tr' ? dictionaries.en : dictionaries.tr;
    text = getNestedValue(fallbackDict, key);
  }

  // If still missing, return the key itself
  if (text === undefined) {
    return key;
  }

  return interpolate(text, params);
}

/**
 * Resolves the initial language using localStorage with fallback to OS / browser locale.
 */
export function resolveInitialLanguage(): SupportedLanguage {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const stored = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (stored === 'tr' || stored === 'en') {
        return stored;
      }
    } catch {
      // localStorage may be inaccessible in restricted contexts
    }
  }

  // Check browser/OS locale with strict BCP-47 subtag check
  const navLang =
    (typeof navigator !== 'undefined' && (navigator.language || (navigator as any).userLanguage)) || '';
  const l = navLang.toLowerCase();
  if (l === 'tr' || l.startsWith('tr-') || l.startsWith('tr_')) {
    return 'tr';
  }

  return 'en';
}

export const detectInitialLanguage = resolveInitialLanguage;

/**
 * Synchronizes HTML document language tag and title with the current language.
 */
function syncDocumentLocale(lang: SupportedLanguage): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.title = getTranslation(lang, 'app.title');
}

export const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  children: React.ReactNode;
  initialLanguage?: SupportedLanguage;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({ children, initialLanguage }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    const initial = initialLanguage || resolveInitialLanguage();
    syncDocumentLocale(initial);
    return initial;
  });

  // Asynchronous OS locale check via Electron IPC if not explicitly passed or stored
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (initialLanguage) return;

    const hasStored = (() => {
      try {
        const item = window.localStorage.getItem(LOCAL_STORAGE_KEY);
        return item === 'tr' || item === 'en';
      } catch {
        return false;
      }
    })();

    if (!hasStored && (window as any).bulutbotAPI?.getLocale) {
      (window as any).bulutbotAPI
        .getLocale()
        .then((osLocale: string) => {
          if (osLocale && typeof osLocale === 'string') {
            const l = osLocale.toLowerCase();
            const detected: SupportedLanguage =
              l === 'tr' || l.startsWith('tr-') || l.startsWith('tr_') ? 'tr' : 'en';
            setLanguageState((prev) => {
              if (prev !== detected) {
                syncDocumentLocale(detected);
                return detected;
              }
              return prev;
            });
          }
        })
        .catch(() => {
          // Gracefully ignore IPC errors
        });
    }
  }, [initialLanguage]);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    if (lang !== 'tr' && lang !== 'en') return;
    setLanguageState(lang);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(LOCAL_STORAGE_KEY, lang);
      } catch {
        // Ignore localStorage quota errors
      }
    }
    syncDocumentLocale(lang);
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      return getTranslation(language, key, params);
    },
    [language]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      t
    }),
    [language, setLanguage, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

const defaultI18nContextValue: I18nContextValue = {
  language: 'tr',
  setLanguage: () => {},
  t: (key, params) => getTranslation('tr', key, params)
};

export const useTranslation = (): I18nContextValue => {
  const context = useContext(I18nContext);
  if (!context) {
    return defaultI18nContextValue;
  }
  return context;
};
