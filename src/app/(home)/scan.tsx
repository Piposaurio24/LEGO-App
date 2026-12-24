import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Vibration, View } from 'react-native';

import { LiveCamera } from '@/components/live-camera';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';
import { useT } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import type { StringKey } from '@/i18n/strings';
import { normalizeBarcode } from '@/lib/barcodes';
import { fetchSetsForBarcode, SetApiError, type SetApiErrorKind } from '@/lib/set-api';

type State =
  | { status: 'scanning' }
  | { status: 'looking' }
  | { status: 'unknown' }
  | { status: 'choose'; sets: string[] }
  | { status: 'error'; kind: SetApiErrorKind | 'generic'; barcode: string };

// Replaces this screen, so Back from the set goes to My sets and not to the camera.
const openSet = (setNum: string) => router.replace({ pathname: '/set/[setNum]', params: { setNum } });

function Button({ label, onPress, main }: { label: string; onPress: () => void; main?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, main && styles.main, { opacity: pressed ? 0.7 : 1 }]}>
      <ThemedText type="smallBold" style={{ color: main ? '#ffffff' : Accent }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export default function ScanScreen() {
  const t = useT();
  const theme = useTheme();
  const [state, setState] = useState<State>({ status: 'scanning' });
  // The lookup under way. A ref, because the camera can report the same barcode again before a re-render.
  const lookup = useRef<AbortController | null>(null);
  useEffect(() => () => lookup.current?.abort(), []);

  const look = useCallback(async (barcode: string) => {
    const ctrl = new AbortController();
    lookup.current = ctrl;
    setState({ status: 'looking' });
    try {
      const sets = await fetchSetsForBarcode(barcode, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (sets.length === 1) openSet(sets[0]);
      else setState(sets.length ? { status: 'choose', sets } : { status: 'unknown' });
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setState({ status: 'error', kind: e instanceof SetApiError ? e.kind : 'generic', barcode });
    }
  }, []);

  const onBarcode = useCallback(
    (data: string) => {
      const barcode = normalizeBarcode(data);
      if (!barcode || lookup.current) return; // a misread, or one is already being looked up
      Vibration.vibrate();
      look(barcode);
    },
    [look],
  );

  function scanAgain() {
    lookup.current = null;
    setState({ status: 'scanning' });
  }

  // The value only has to be new each time, so My sets notices it.
  const typeNumber = () => router.dismissTo({ pathname: '/', params: { type: String(Date.now()) } });

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}>
      {state.status === 'scanning' ? (
        <LiveCamera
          title={t('home.scanBarcode')}
          why={t('scan.why')}
          caption={t('scan.caption')}
          accessibilityLabel={t('scan.previewA11y')}
          onBarcode={onBarcode}
        />
      ) : (
        <ThemedView type="backgroundElement" style={styles.card} accessibilityLiveRegion="polite">
          {state.status === 'looking' && <ActivityIndicator />}
          <ThemedText style={styles.centerText}>
            {t(state.status === 'error' ? (`error.${state.kind}` as StringKey) : `scan.${state.status}`)}
          </ThemedText>
          {state.status === 'choose' && (
            <View style={styles.sets}>
              {state.sets.map((n) => (
                <Button key={n} label={n} onPress={() => openSet(n)} />
              ))}
            </View>
          )}
          {state.status === 'error' && <Button label={t('common.tryAgain')} onPress={() => look(state.barcode)} main />}
          {state.status !== 'looking' && <Button label={t('scan.again')} onPress={scanAgain} />}
        </ThemedView>
      )}
      <Button label={t('scan.typeNumber')} onPress={typeNumber} main={state.status === 'unknown'} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.three, gap: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  card: { borderRadius: Spacing.four, padding: Spacing.four, gap: Spacing.three, alignItems: 'center' },
  centerText: { textAlign: 'center' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
  button: {
    borderWidth: 1.5,
    borderColor: Accent,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
  },
  main: { backgroundColor: Accent },
});
