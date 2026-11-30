import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import so from './so.json';
import en from './en.json';
import type { Lang } from '../lib/format';

export type I18nKey = keyof typeof en;
const dict: Record<Lang, Record<string, string>> = { so, en };
const LANG_KEY = 'karti_lang';

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: I18nKey | (string & {})) => string;
  authError: (err: { code?: string; message?: string } | null | undefined) => string;
}

const Ctx = createContext<I18nCtx | null>(null);

function detectDefaultLang(): Lang {
  const envDefault = process.env.EXPO_PUBLIC_DEFAULT_LOCALE;
  if (envDefault === 'en') return 'en';
  try {
    const locales = Localization.getLocales();
    const first = locales?.[0]?.languageCode ?? 'so';
    if (first.startsWith('so')) return 'so';
  } catch {
    // fallback to 'so'
  }
  return 'so';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectDefaultLang);

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY)
      .then((stored) => {
        if (stored === 'so' || stored === 'en') {
          setLangState(stored);
        }
      })
      .catch(() => {});
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(LANG_KEY, l).catch(() => {});
  }, []);

  const t = useCallback(
    (k: I18nKey | (string & {})): string => {
      return dict[lang][k] ?? dict.en[k] ?? String(k);
    },
    [lang],
  );

  const authError = useCallback(
    (err: { code?: string; message?: string } | null | undefined): string => {
      if (!err) return t('err.generic');
      if (err.code) {
        const key = `err.${err.code}`;
        if (dict[lang][key] || dict.en[key]) return t(key);
      }
      const msg = (err.message ?? '').toLowerCase();
      if (msg.includes('invalid login credentials')) return t('err.invalid_credentials');
      if (msg.includes('email not confirmed')) return t('err.email_not_confirmed');
      if (msg.includes('user is banned')) return t('err.user_banned');
      if (msg.includes('already registered')) return t('err.user_already_exists');
      if (msg.includes('rate limit')) return t('err.over_request_rate_limit');
      return err.message || t('err.generic');
    },
    [lang, t],
  );

  return React.createElement(
    Ctx.Provider,
    { value: { lang, setLang, t, authError } },
    children,
  );
}

export function useI18n(): I18nCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
