import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import HomeLayout from '@/app/(home)/_layout';
import MySetsScreen from '@/app/(home)/index';
import FindPartScreen from '@/app/(home)/set/[setNum]/find';
import SetScreen from '@/app/(home)/set/[setNum]/index';
import { __resetForTests } from '@/lib/found-store';

import { __camera } from '../__mocks__/expo-camera';
import { rawSet, row, setReply } from './fixtures';

jest.mock('expo-camera', () => jest.requireActual('../__mocks__/expo-camera'));

const routes = {
  '(home)/_layout': HomeLayout,
  '(home)/index': MySetsScreen,
  '(home)/set/[setNum]/index': SetScreen,
  '(home)/set/[setNum]/find': FindPartScreen,
};

const parts = [row('3024', 1, 3, false, { name: 'Plate 1 x 1' })];

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetForTests();
  __camera.reset();
  globalThis.fetch = jest.fn(() => Promise.resolve(setReply(rawSet, parts))) as unknown as typeof fetch;
});

async function openFind() {
  await renderRouter(routes, { initialUrl: '/set/42678-1/find?part=3024:1' });
  await screen.findByText('Part 3024 · need 3', {}, { timeout: 4000 });
}

it('asks before using the camera, then shows the live view', async () => {
  await openFind();
  expect(screen.queryByTestId('camera-preview')).toBeNull();
  expect(screen.getByText(/Hold your phone over the pile/)).toBeTruthy();

  await fireEvent.press(screen.getByText('Turn on camera'));
  expect(screen.getByTestId('camera-preview')).toBeTruthy();
  expect(screen.getByText('Look for Blue')).toBeTruthy();
  expect(__camera.lastProps).toMatchObject({ facing: 'back', enableTorch: false });
});

it('only promises to box the parts the camera model is learning', async () => {
  await openFind();
  expect(screen.getByText(/Coming soon: point your phone/)).toBeTruthy();
  expect(screen.queryByText(/won't be able to box this part/)).toBeNull();
});

it('says so when the camera will not know the part, and still gives the tip', async () => {
  const unknown = [row('973', 1, 1, false, { name: 'Torso' })];
  globalThis.fetch = jest.fn(() => Promise.resolve(setReply(rawSet, unknown))) as unknown as typeof fetch;
  await renderRouter(routes, { initialUrl: '/set/42678-1/find?part=973:1' });
  await screen.findByText(/won't be able to box this part/, {}, { timeout: 4000 });
  expect(screen.getByText(/spread the pieces in one layer/)).toBeTruthy();
  expect(screen.queryByText(/Coming soon/)).toBeNull();
});

it('goes straight to the live view when access was given before', async () => {
  __camera.set('granted');
  await openFind();
  expect(screen.getByTestId('camera-preview')).toBeTruthy();
  expect(screen.queryByText('Turn on camera')).toBeNull();
});

it('when access is blocked, points to Settings instead of asking again', async () => {
  __camera.set('blocked');
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  await openFind();
  expect(screen.getByText(/Camera access is off/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Open Settings'));
  expect(open).toHaveBeenCalled();
  expect(screen.queryByTestId('camera-preview')).toBeNull();
});

it('saying no keeps the rest of Find it working', async () => {
  __camera.answer('blocked');
  await openFind();
  await fireEvent.press(screen.getByText('Turn on camera'));
  expect(screen.getByText('Open Settings')).toBeTruthy();

  await fireEvent.press(screen.getByLabelText('Found one'));
  expect(screen.getByLabelText('1 of 3 found')).toBeTruthy();
});

it('the light switches on and off', async () => {
  __camera.set('granted');
  await openFind();
  const light = () => screen.getByRole('switch', { name: 'Light' });
  expect(screen.getByText('Light off')).toBeTruthy();

  await fireEvent.press(light());
  expect(__camera.lastProps?.enableTorch).toBe(true);
  expect(light().props.accessibilityState).toMatchObject({ checked: true });
  expect(screen.getByText('Light on')).toBeTruthy();

  await fireEvent.press(light());
  expect(__camera.lastProps?.enableTorch).toBe(false);
});

it('if the camera fails to start, says so and can try again', async () => {
  __camera.set('granted');
  await openFind();
  await act(async () => __camera.lastProps?.onMountError({ message: 'busy' }));
  expect(screen.queryByTestId('camera-preview')).toBeNull();
  expect(screen.getByText("The camera couldn't start.")).toBeTruthy();

  await fireEvent.press(screen.getByText('Try again'));
  expect(screen.getByTestId('camera-preview')).toBeTruthy();
});

it('the camera goes away when you leave Find it', async () => {
  __camera.set('granted');
  await renderRouter(routes, { initialUrl: '/set/42678-1' });
  await screen.findByLabelText('0 of 3 pieces found', {}, { timeout: 4000 });
  await fireEvent.press(screen.getByLabelText(/^Plate 1 x 1, Blue/));
  expect(await screen.findByTestId('camera-preview')).toBeTruthy();

  await testRouter.back();
  expect(screen.queryByTestId('camera-preview')).toBeNull();
});
