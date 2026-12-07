// "Can't find it?" view for one part. The live camera finder replaces the
// placeholder box in Phase 6; counting already works here.
import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ColorSwatch, PartThumb, StepButton } from '@/components/part-bits';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';
import { useT } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import type { PartLine } from '@/lib/parts';

export function FindPartView({
  line,
  found: n,
  add,
  setCount,
  note,
}: {
  line: PartLine;
  /** Found so far, already capped at line.quantity. */
  found: number;
  add: (line: PartLine, delta: number) => void;
  setCount: (line: PartLine, count: number) => void;
  /** Optional extra line, e.g. which sets need this part. */
  note?: string;
}) {
  const theme = useTheme();
  const t = useT();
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
          {note ? (
            <ThemedText type="small" themeColor="textSecondary">
              {note}
            </ThemedText>
          ) : null}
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
