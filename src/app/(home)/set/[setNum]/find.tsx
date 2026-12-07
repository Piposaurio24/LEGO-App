import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ColorSwatch, PartThumb, StepButton } from '@/components/part-bits';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';
import { useFoundCounts } from '@/hooks/use-found-counts';
import { useSetManifest } from '@/hooks/use-set-manifest';
import { useT } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { foundOf } from '@/lib/checklist';

// "Can't find it?" screen for one part. The live camera finder replaces the
// placeholder box in Phase 6; counting already works here.
export default function FindPartScreen() {
  const { setNum, part } = useLocalSearchParams<{ setNum: string; part: string }>();
  const { state } = useSetManifest(setNum);
  const { found, add, setCount } = useFoundCounts(setNum);
  const theme = useTheme();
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

  const n = foundOf(line, found);
  const done = n >= line.quantity;

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: t('find.title') }} />

      <ThemedView type="backgroundElement" style={styles.card}>
        <PartThumb uri={line.imageUrl} size={96} />
        <View style={styles.info}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('find.lookingFor')}
          </ThemedText>
          <ThemedText type="smallBold">{line.name}</ThemedText>
          <View style={styles.colorRow}>
            <ColorSwatch color={line.color} size={14} />
            <ThemedText type="small">{line.color.name}</ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {t('find.partNeed', { part: line.partNum, qty: line.quantity })}
            {line.spares > 0 ? t('find.spare', { n: line.spares }) : ''}
          </ThemedText>
        </View>
      </ThemedView>

      <ThemedView type="backgroundSelected" style={styles.camera}>
        <ThemedText type="smallBold">{t('find.camera')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('find.cameraSoon')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('find.tip', { colour: line.color.name })}
        </ThemedText>
      </ThemedView>

      <View style={styles.counter}>
        <StepButton label="−" disabled={n === 0} onPress={() => add(line, -1)} accessibilityLabel={t('find.oneLess')} />
        <ThemedText type="subtitle" accessibilityLabel={t('find.countA11y', { n, qty: line.quantity })}>
          {n} / {line.quantity}
        </ThemedText>
        <StepButton label="+" disabled={done} onPress={() => add(line, 1)} accessibilityLabel={t('find.foundOne')} />
      </View>

      <Pressable
        onPress={() => {
          setCount(line, line.quantity);
          router.back();
        }}
        disabled={done}
        accessibilityRole="button"
        style={({ pressed }) => [styles.button, { opacity: done ? 0.4 : pressed ? 0.7 : 1 }]}>
        <ThemedText style={styles.buttonText}>{done ? t('find.allFound') : t('find.markAll')}</ThemedText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  centerText: { textAlign: 'center' },
  content: { padding: Spacing.three, gap: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  card: { flexDirection: 'row', gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.four, alignItems: 'center' },
  info: { flex: 1, gap: Spacing.half },
  colorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  camera: {
    minHeight: 240,
    borderRadius: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  counter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.four },
  button: { backgroundColor: Accent, borderRadius: Spacing.three, paddingVertical: Spacing.three, alignItems: 'center' },
  buttonText: { color: '#ffffff', fontWeight: 700 },
});
