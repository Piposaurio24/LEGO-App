// User settings, kept on the phone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import type { Lang } from '../i18n/strings';

export type LanguageSetting = 'system' | Lang;

export type Settings = {
  language: LanguageSetting;
  colorBlind: boolean;
  /** The first-run intro has been seen (or skipped). */
  onboarded: boolean;
};

export const DEFAULT_SETTINGS: Settings = { language: 'system', colorBlind: false, onboarded: false };

const KEY = 'settings:v1';

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<Settings>) : {};
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}

/** The phone's preferred language if we speak it, else English. */
export function systemLanguage(): Lang {
  try {
    for (const l of getLocales()) {
      if (l.languageCode === 'es') return 'es';
      if (l.languageCode === 'en') return 'en';
    }
  } catch {
    // fall through
  }
  return 'en';
}

export function resolveLanguage(s: LanguageSetting): Lang {
  return s === 'system' ? systemLanguage() : s;
}
