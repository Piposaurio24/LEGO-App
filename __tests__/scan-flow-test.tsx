import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, testRouter, waitFor } from 'expo-router/testing-library';
import { TextInput, Vibration } from 'react-native';

import HomeLayout from '@/app/(home)/_layout';
import MySetsScreen from '@/app/(home)/index';
import ScanScreen from '@/app/(home)/scan';
import FindPartScreen from '@/app/(home)/set/[setNum]/find';
import SetScreen from '@/app/(home)/set/[setNum]/index';
import { __resetForTests } from '@/lib/found-store';

import { __camera } from '../__mocks__/expo-camera';
import { jsonResponse, rawSet, row, setReply } from './fixtures';

jest.mock('expo-camera', () => jest.requireActual('../__mocks__/expo-camera'));

const routes = {
  '(home)/_layout': HomeLayout,
  '(home)/index': MySetsScreen,
  '(home)/scan': ScanScreen,
  '(home)/set/[setNum]/index': SetScreen,
  '(home)/set/[setNum]/find': FindPartScreen,
};

const VAN = '5702018054895';
const BAG = '5702018066980';
const UNKNOWN = '4006381333931';
const sets: Record<string, string[]> = { [VAN]: ['42678-1'], '0673419421683': ['42678-1'], [BAG]: ['71052-1', '71052-2'] };

let lookups: string[];
let offline: boolean;
let vibrate: jest.SpyInstance;

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetForTests();
  __camera.reset();
  __camera.set('granted');
  lookups = [];
  offline = false;
  vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  globalThis.fetch = jest.fn(async (url: string, init?: RequestInit) => {
    if (offline) throw new TypeError('Network request failed');
    if (!url.endsWith('/rest/v1/rpc/sets_for_barcode')) return setReply(rawSet, [row('3023', 4, 2)]);
    const { code } = JSON.parse(String(init?.body));
    lookups.push(code);
    return jsonResponse(200, sets[code] ?? []);
  }) as unknown as typeof fetch;
});
afterEach(() => vibrate.mockRestore());

async function openScan() {
  await renderRouter(routes, { initialUrl: '/' });
  await fireEvent.press(await screen.findByText('Scan box barcode'));
  expect(screen).toHavePathname('/scan');
}
const scan = (data: string) => act(async () => __camera.lastProps!.onBarcodeScanned({ type: 'ean13', data }));

it('scanning a box opens its set, and Back goes to My sets', async () => {
  await openScan();
  expect(__camera.lastProps!.barcodeScannerSettings).toEqual({ barcodeTypes: ['ean13', 'upc_a'] });
  await scan(VAN);
  expect(await screen.findByLabelText('0 of 2 pieces found')).toBeTruthy();
  expect(screen).toHavePathname('/set/42678-1');
  expect(vibrate).toHaveBeenCalledTimes(1);

  await testRouter.back();
  expect(screen).toHavePathname('/');
});

it('a 12-digit UPC finds the same set', async () => {
  await openScan();
  await scan('673419421683');
  await waitFor(() => expect(screen).toHavePathname('/set/42678-1'));
  expect(lookups).toEqual(['0673419421683']);
});

it('the camera reporting the barcode many times counts as one scan; misreads are ignored', async () => {
  await openScan();
  const { onBarcodeScanned } = __camera.lastProps!;
  await act(async () => {
    onBarcodeScanned({ type: 'ean13', data: '5702018054896' }); // wrong check digit
    for (let i = 0; i < 5; i++) onBarcodeScanned({ type: 'ean13', data: UNKNOWN });
  });
  expect(await screen.findByText(/We don't know this barcode/)).toBeTruthy();
  expect(lookups).toEqual([UNKNOWN]);
  expect(vibrate).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('camera-preview')).toBeNull(); // camera off while showing the answer
});

it('an unknown barcode: type the number, with the keyboard open', async () => {
  const focus = jest.spyOn(TextInput.prototype as any, 'focus').mockImplementation(() => {});
  await openScan();
  await scan(UNKNOWN);
  await fireEvent.press(await screen.findByText('Type the set number'));
  expect(screen).toHavePathname('/');
  await waitFor(() => expect(focus).toHaveBeenCalled(), { timeout: 2000 });
  focus.mockRestore();
});

it('Scan again turns the camera back on and reads the next box', async () => {
  await openScan();
  await scan(UNKNOWN);
  await fireEvent.press(await screen.findByText('Scan again'));
  expect(screen.getByTestId('camera-preview')).toBeTruthy();
  await scan(VAN);
  await waitFor(() => expect(screen).toHavePathname('/set/42678-1'));
});

it('a barcode shared by several sets asks which one', async () => {
  await openScan();
  await scan(BAG);
  expect(await screen.findByText(/Several sets share this barcode/)).toBeTruthy();
  await fireEvent.press(screen.getByText('71052-2'));
  expect(screen).toHavePathname('/set/71052-2');
});

it('offline: says so, and Try again looks up the same barcode', async () => {
  offline = true;
  await openScan();
  await scan(VAN);
  expect(await screen.findByText(/Can't reach the server/, {}, { timeout: 5000 })).toBeTruthy();
  offline = false;
  await fireEvent.press(screen.getByText('Try again'));
  await waitFor(() => expect(screen).toHavePathname('/set/42678-1'));
}, 10_000);

it('without camera access you can still go and type the number', async () => {
  __camera.set('blocked');
  await openScan();
  expect(screen.getByText(/Camera access is off/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Type the set number'));
  expect(screen).toHavePathname('/');
});
