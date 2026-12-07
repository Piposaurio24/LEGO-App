import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { makeT, type Lang, type Translate } from '@/i18n/strings';
import { DEFAULT_SETTINGS, loadSettings, resolveLanguage, saveSettings, type Settings } from '@/lib/settings';

type SettingsContext = {
  settings: Settings;
  /** False until saved settings have been read; the intro waits for this. */
  loaded: boolean;
  lang: Lang;
  t: Translate;
  update: (patch: Partial<Settings>) => void;
};

function makeValue(settings: Settings, loaded: boolean, update: SettingsContext['update']): SettingsContext {
  const lang = resolveLanguage(settings.language);
  return { settings, loaded, lang, t: makeT(lang), update };
}

// Screens rendered without the provider (e.g. in tests) get the defaults.
const Ctx = createContext<SettingsContext>(makeValue(DEFAULT_SETTINGS, true, () => {}));

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    loadSettings().then((s) => {
      if (!live) return;
      setSettings(s);
      setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => makeValue(settings, loaded, update), [settings, loaded, update]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSettings = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;
