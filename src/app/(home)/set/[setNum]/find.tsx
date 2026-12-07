import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { FindPartView } from '@/components/find-part-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useFoundCounts } from '@/hooks/use-found-counts';
import { useSetManifest } from '@/hooks/use-set-manifest';
import { useT } from '@/hooks/use-settings';
import { foundOf } from '@/lib/checklist';

export default function FindPartScreen() {
  const { setNum, part } = useLocalSearchParams<{ setNum: string; part: string }>();
  const { state } = useSetManifest(setNum);
  const { found, add, setCount } = useFoundCounts(setNum);
  const t = useT();

  if (state.status !== 'ready' || !found) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: t('find.title') }} />
        {state.status === 'error' ? <ThemedText>{t(`error.${state.kind}`)}</ThemedText> : <ActivityIndicator />}
      </ThemedView>
    );
  }

  const line = state.manifest.parts.find((l) => l.key === part);
  if (!line) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: t('find.title') }} />
        <ThemedText>{t('find.notInSet', { setNum })}</ThemedText>
      </ThemedView>
    );
  }

  return <FindPartView line={line} found={foundOf(line, found)} add={add} setCount={setCount} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
});
