// Test stand-in for expo-camera: no real camera, but the permission flow and
// the preview's props can be driven from tests through __camera.
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';

type Permission = {
  granted: boolean;
  canAskAgain: boolean;
  status: 'granted' | 'denied' | 'undetermined';
  expires: 'never';
};

const undetermined: Permission = { granted: false, canAskAgain: true, status: 'undetermined', expires: 'never' };
const granted: Permission = { granted: true, canAskAgain: true, status: 'granted', expires: 'never' };
const blocked: Permission = { granted: false, canAskAgain: false, status: 'denied', expires: 'never' };

let permission: Permission = undetermined;
let nextAnswer: Permission = granted;
const listeners = new Set<() => void>();
const publish = (p: Permission) => {
  permission = p;
  listeners.forEach((l) => l());
};

export const __camera = {
  /** Props of the last rendered CameraView. */
  lastProps: null as null | Record<string, any>,
  reset() {
    permission = undetermined;
    nextAnswer = granted;
    this.lastProps = null;
  },
  set(p: 'undetermined' | 'granted' | 'blocked') {
    publish({ undetermined, granted, blocked }[p]);
  },
  /** What the next permission request answers. */
  answer(p: 'granted' | 'blocked') {
    nextAnswer = { granted, blocked }[p];
  },
};

async function requestPermission() {
  publish(nextAnswer);
  return nextAnswer;
}

export function useCameraPermissions() {
  const p = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => permission,
  );
  return [p, requestPermission, async () => permission] as const;
}

export function CameraView(props: Record<string, any>) {
  __camera.lastProps = props;
  return <View testID="camera-preview" accessibilityLabel={props.accessibilityLabel} />;
}
