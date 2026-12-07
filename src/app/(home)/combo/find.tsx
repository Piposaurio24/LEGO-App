import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { FindPartView } from '@/components/find-part-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCombinedFound, useCombinedManifest } from '@/hooks/use-combined-sets';
import { useT } from '@/hooks/use-settings';
import { foundOf } from '@/lib/checklist';
import { neededByNote, parseSetList } from '@/lib/combined';

export default function CombinedFindScreen() {
  const { sets, part } = useLocalSearchParams<{ sets: string; part: string }>();
  const setNums = useMemo(() => parseSetList(sets), [sets]);
  const { state } = useCombinedManifest(setNums);
  const m = state.status === 'ready' ? state.manifest : null;
  const { found, add, setCount } = useCombinedFound(m);
  const t = useT();

  if (!m || !found) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: t('find.title') }} />
        {state.status === 'error' ? <ThemedText>{t(`error.${state.kind}`)}</ThemedText> : <ActivityIndicator />}
      </ThemedView>
    );
  }

  const line = m.parts.find((l) => l.key === part);
  if (!line) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: t('find.title') }} />
        <ThemedText>{t('combo.notInSets')}</ThemedText>
      </ThemedView>
    );
  }

  return (
    <FindPartView line={line} found={foundOf(line, found)} add={add} setCount={setCount} note={neededByNote(line, t)} />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
});
