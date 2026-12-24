import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';

import HomeLayout from '@/app/(home)/_layout';
import MySetsScreen from '@/app/(home)/index';
import FindPartScreen from '@/app/(home)/set/[setNum]/find';
import SetScreen from '@/app/(home)/set/[setNum]/index';
import { __resetForTests } from '@/lib/found-store';

import { askedFor, rawSet, row, setReply, unknownSetReply } from './fixtures';

const routes = {
  '(home)/_layout': HomeLayout,
  '(home)/index': MySetsScreen,
  '(home)/set/[setNum]/index': SetScreen,
  '(home)/set/[setNum]/find': FindPartScreen,
};

const parts = [row('3023', 4, 2), row('3001', 1, 1), row('3001', 1, 1, true)];
let fetchMock: jest.Mock;

/** Answers like our server for set 42678-1, and "not found" for anything else. */
function fakeServer(_url: string, init?: RequestInit) {
  return Promise.resolve(askedFor(init) === '42678-1' ? setReply(rawSet, parts) : unknownSetReply());
}

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetForTests();
  fetchMock = jest.fn(fakeServer);
  globalThis.fetch = fetchMock;
});

async function openSet(input: string) {
  await fireEvent.changeText(screen.getByLabelText('Set number'), input);
  await fireEvent.press(screen.getByText('Find parts'));
}

it('a bad set number shows a hint and stays on the screen', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await openSet('hello?');
  expect(screen.getByText(/Type the number printed on the box/)).toBeTruthy();
  expect(screen).toHavePathname('/');
  expect(fetchMock).not.toHaveBeenCalled();
});

it('the hint goes away when you start typing again', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await openSet('x');
  await fireEvent.changeText(screen.getByLabelText('Set number'), '4');
  expect(screen.queryByText(/Type the number printed on the box/)).toBeNull();
});

it('typing a set number opens the set and lists its parts', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await openSet(' 42678 ');
  expect(screen).toHavePathname('/set/42678-1');

  expect(await screen.findByLabelText('0 of 3 pieces found')).toBeTruthy(); // the spare is not counted
  expect(screen.getByLabelText('Part 3023, Red, 0 of 2 found')).toBeTruthy();
  expect(screen.getByLabelText('Part 3001, Blue, 0 of 1 found')).toBeTruthy();
});

it('an unknown set says so, with no pointless retry button', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await openSet('99999');
  expect(await screen.findByText(/couldn't find that set/)).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
});

it('when offline, Try again recovers once the connection is back', async () => {
  fetchMock.mockImplementation(() => Promise.reject(new TypeError('Network request failed')));
  await renderRouter(routes, { initialUrl: '/set/42678-1' });
  expect(await screen.findByText(/Can't reach the server/, {}, { timeout: 5000 })).toBeTruthy();

  fetchMock.mockImplementation(fakeServer);
  await fireEvent.press(screen.getByText('Try again'));
  expect(await screen.findByText('Part 3023')).toBeTruthy();
}, 10_000);

it('an opened set is saved: it shows on My sets and reopens without the network', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await openSet('42678');
  await screen.findByText('Part 3023');
  const callsAfterFirstOpen = fetchMock.mock.calls.length;

  await testRouter.back();
  expect(await screen.findByText('Pet Accessories Van')).toBeTruthy();
  expect(screen.getByText(/3 pieces · not started/)).toBeTruthy();

  // Offline now: the saved copy must still open.
  fetchMock.mockImplementation(() => Promise.reject(new TypeError('Network request failed')));
  await fireEvent.press(screen.getByText('Pet Accessories Van'));
  expect(await screen.findByText('Part 3023')).toBeTruthy();
  expect(fetchMock.mock.calls.length).toBe(callsAfterFirstOpen);
});
