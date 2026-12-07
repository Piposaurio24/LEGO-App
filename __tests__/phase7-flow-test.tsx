import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { Slot } from 'expo-router';
import { fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import HomeLayout from '@/app/(home)/_layout';
import MySetsScreen from '@/app/(home)/index';
import FindPartScreen from '@/app/(home)/set/[setNum]/find';
import SetScreen from '@/app/(home)/set/[setNum]/index';
import SettingsScreen from '@/app/settings';
import { IntroGate } from '@/components/intro';
import { SettingsProvider } from '@/hooks/use-settings';
import { __resetForTests } from '@/lib/found-store';
import { loadSettings, type Settings } from '@/lib/settings';

import { jsonResponse, rawSet, row } from './fixtures';

// Same shape as the app's root layout, minus the native tab bar.
function TestRoot() {
  return (
    <SettingsProvider>
      <Slot />
      <IntroGate />
    </SettingsProvider>
  );
}

const routes = {
  _layout: TestRoot,
  '(home)/_layout': HomeLayout,
  '(home)/index': MySetsScreen,
  '(home)/set/[setNum]/index': SetScreen,
  '(home)/set/[setNum]/find': FindPartScreen,
  settings: SettingsScreen,
};

const parts = [
  row('3023', 4, 2, false, { part_cat_id: 14, name: 'Plate 1 x 2' }),
  row('3001', 1, 1, false, { part_cat_id: 11, name: 'Brick 2 x 4' }),
];

async function start(settings: Partial<Settings>, url = '/') {
  await AsyncStorage.setItem('settings:v1', JSON.stringify({ onboarded: true, ...settings }));
  await renderRouter(routes, { initialUrl: url });
}

beforeAll(() => {
  process.env.EXPO_PUBLIC_REBRICKABLE_API_KEY = 'test-key';
});

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetForTests();
  globalThis.fetch = jest.fn((url: string) =>
    Promise.resolve(
      url.includes('/parts/') ? jsonResponse(200, { count: 2, next: null, results: parts }) : jsonResponse(200, rawSet),
    ),
  ) as unknown as typeof fetch;
});

describe('Spanish', () => {
  it('My sets is in Spanish, including the bad-number hint', async () => {
    await start({ language: 'es' });
    expect(await screen.findByText('Buscar piezas')).toBeTruthy();
    await fireEvent.press(screen.getByText('Buscar piezas'));
    expect(screen.getByText('Escribe el número que aparece en la caja, como 31058.')).toBeTruthy();
  });

  it('the checklist and its buttons are in Spanish', async () => {
    await start({ language: 'es' }, '/set/42678-1');
    expect(await screen.findByLabelText('0 de 3 piezas encontradas')).toBeTruthy();
    expect(screen.getByText('Faltan')).toBeTruthy();
    expect(screen.getByText('Por tipo')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Encontré una: Brick 2 x 4'));
    expect(screen.getByLabelText('1 de 3 piezas encontradas')).toBeTruthy();
  });

  it('errors are in Spanish', async () => {
    (globalThis.fetch as jest.Mock).mockImplementation(() => Promise.resolve(jsonResponse(404, {})));
    await start({ language: 'es' }, '/set/1-1');
    expect(await screen.findByText('No encontramos ese set. Revisa el número de la caja.')).toBeTruthy();
  });

  it('switching language in Settings changes the app at once', async () => {
    await start({ language: 'en' }, '/settings');
    expect(screen.getByText('Settings')).toBeTruthy();
    await fireEvent.press(screen.getByText('Español'));
    expect(screen.getByText('Ajustes')).toBeTruthy();
    expect((await loadSettings()).language).toBe('es');
  });
});

describe('colour-blind mode', () => {
  it('shows letter codes on colours and strikes through finished parts', async () => {
    await start({ colorBlind: true }, '/set/42678-1');
    await screen.findByLabelText('0 of 3 pieces found');
    // The tags are hidden from screen readers, which already read the full colour name.
    expect(screen.getAllByText('Blu', { includeHiddenElements: true }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Blu')).toBeNull();

    await fireEvent.press(screen.getByText('All'));
    await fireEvent.press(screen.getByLabelText('Found one Brick 2 x 4'));
    const name = screen.getByText('Brick 2 x 4');
    expect(StyleSheet.flatten(name.props.style).textDecorationLine).toBe('line-through');
  });

  it('is off by default: no codes, no strike-through', async () => {
    await start({}, '/set/42678-1');
    await screen.findByLabelText('0 of 3 pieces found');
    expect(screen.queryByText('Blu', { includeHiddenElements: true })).toBeNull();
  });

  it('can be switched on from Settings', async () => {
    await start({}, '/settings');
    await fireEvent(screen.getByLabelText('Colour-blind friendly'), 'valueChange', true);
    expect((await loadSettings()).colorBlind).toBe(true);
  });
});

describe('intro', () => {
  it('shows on first launch, steps through, and does not come back', async () => {
    await renderRouter(routes, { initialUrl: '/' }); // no saved settings: first launch
    expect(await screen.findByText('Type your set number')).toBeTruthy();
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Tick off your pieces')).toBeTruthy();
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText("Can't find one?")).toBeTruthy();
    expect(screen.queryByText('Skip')).toBeNull(); // last page
    await fireEvent.press(screen.getByText('Get started'));
    expect(screen.queryByText("Can't find one?")).toBeNull();
    expect((await loadSettings()).onboarded).toBe(true);
  });

  it('Skip closes it straight away', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(await screen.findByText('Skip'));
    expect(screen.queryByText('Type your set number')).toBeNull();
    expect((await loadSettings()).onboarded).toBe(true);
  });

  it('is not shown once seen', async () => {
    await start({}, '/');
    await screen.findByText('Find parts');
    expect(screen.queryByText('Type your set number')).toBeNull();
  });

  it('"Show the intro again" in Settings brings it back', async () => {
    await start({}, '/settings');
    await fireEvent.press(screen.getByText('Show the intro again'));
    expect(screen.getByText('Type your set number')).toBeTruthy();
  });

  it('follows the chosen language', async () => {
    await AsyncStorage.setItem('settings:v1', JSON.stringify({ language: 'es' }));
    await renderRouter(routes, { initialUrl: '/' });
    expect(await screen.findByText('Escribe el número de tu set')).toBeTruthy();
    expect(screen.getByText('Saltar')).toBeTruthy();
  });
});

describe('offline pictures', () => {
  it('downloads the set picture and every thumbnail when a set is fetched, and again when reopened', async () => {
    const prefetch = jest.spyOn(Image, 'prefetch').mockResolvedValue(true);
    await start({}, '/');
    await fireEvent.changeText(await screen.findByLabelText('Set number'), '42678');
    await fireEvent.press(screen.getByText('Find parts'));
    await screen.findByLabelText('0 of 3 pieces found');
    expect(prefetch).toHaveBeenCalledWith(
      ['https://img.example/set.jpg', 'https://img.example/3001.png', 'https://img.example/3023.png'],
      'disk',
    );

    await testRouter.back();
    await fireEvent.press(await screen.findByText('Pet Accessories Van')); // from the cache this time
    await screen.findByLabelText('0 of 3 pieces found');
    expect(prefetch).toHaveBeenCalledTimes(2);
    prefetch.mockRestore();
  });

  it('a failed picture download does not break the set', async () => {
    const prefetch = jest.spyOn(Image, 'prefetch').mockRejectedValue(new Error('offline'));
    await start({}, '/set/42678-1');
    expect(await screen.findByLabelText('0 of 3 pieces found')).toBeTruthy();
    prefetch.mockRestore();
  });
});
