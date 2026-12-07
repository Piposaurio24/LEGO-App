import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';

import { colorCode, inkOn } from '@/components/part-bits';
import { en, es, makeT, type StringKey } from '@/i18n/strings';
import { DEFAULT_SETTINGS, loadSettings, resolveLanguage, saveSettings } from '@/lib/settings';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('strings', () => {
  const keys = Object.keys(en) as StringKey[];

  it('Spanish has every English key and nothing extra', () => {
    expect(Object.keys(es).sort()).toEqual([...keys].sort());
  });

  it.each(keys)('%s: Spanish is filled in and uses the same {placeholders}', (k) => {
    expect(es[k].trim()).not.toBe('');
    expect(placeholders(es[k])).toEqual(placeholders(en[k]));
  });

  it('fills placeholders and leaves unknown ones alone', () => {
    const t = makeT('es');
    expect(t('home.foundOf', { found: 3, total: 10 })).toBe('3 / 10 encontradas');
    expect(t('home.removeTitle')).toBe('¿Quitar {name}?');
    expect(makeT('en')('set.piecesFoundA11y', { found: 1, total: 6 })).toBe('1 of 6 pieces found');
  });
});

describe('language choice', () => {
  const mockLocales = (codes: (string | null)[]) =>
    jest
      .spyOn(Localization, 'getLocales')
      .mockReturnValue(codes.map((c) => ({ languageCode: c, languageTag: c ?? '' })) as never);
  afterEach(() => jest.restoreAllMocks());

  it('follows the phone when set to system', () => {
    mockLocales(['es']);
    expect(resolveLanguage('system')).toBe('es');
    mockLocales(['en']);
    expect(resolveLanguage('system')).toBe('en');
  });

  it('uses the first phone language we speak', () => {
    mockLocales(['fr', 'es', 'en']);
    expect(resolveLanguage('system')).toBe('es');
  });

  it('falls back to English', () => {
    mockLocales(['de', null]);
    expect(resolveLanguage('system')).toBe('en');
  });

  it('a chosen language wins over the phone', () => {
    mockLocales(['es']);
    expect(resolveLanguage('en')).toBe('en');
  });
});

describe('settings storage', () => {
  beforeEach(() => AsyncStorage.clear());

  it('defaults, then remembers what was saved', async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
    await saveSettings({ language: 'es', colorBlind: true, onboarded: true });
    expect(await loadSettings()).toEqual({ language: 'es', colorBlind: true, onboarded: true });
  });

  it('fills in settings added in a later version', async () => {
    await AsyncStorage.setItem('settings:v1', JSON.stringify({ language: 'es' }));
    expect(await loadSettings()).toEqual({ ...DEFAULT_SETTINGS, language: 'es' });
  });

  it('corrupt settings fall back to defaults', async () => {
    await AsyncStorage.setItem('settings:v1', '{nope');
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});

describe('colour-blind codes', () => {
  it.each([
    ['Dark Bluish Gray', 'DBG'],
    ['Light Bluish Gray', 'LBG'],
    ['Trans-Clear', 'TC'],
    ['Trans-Light Blue', 'TLB'],
    ['Reddish Brown', 'RB'],
    ['Red', 'Red'],
    ['Black', 'Bla'],
    ['Blue', 'Blu'],
  ])('%s -> %s', (name, code) => expect(colorCode(name)).toBe(code));

  it('picks readable text on light and dark colours', () => {
    expect(inkOn('#FFFFFF')).toBe('#000000'); // White
    expect(inkOn('#F2CD37')).toBe('#000000'); // Yellow
    expect(inkOn('#05131D')).toBe('#ffffff'); // Black
    expect(inkOn('#0055BF')).toBe('#ffffff'); // Blue
  });
});
