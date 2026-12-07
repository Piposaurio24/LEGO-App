// Small pieces shared by the checklist and the find screen.
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Accent, Spacing } from '@/constants/theme';
import { useSettings, useT } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import type { PartColor } from '@/lib/parts';

export function PartThumb({ uri, size = 56, recyclingKey }: { uri: string | null; size?: number; recyclingKey?: string }) {
  const theme = useTheme();
  const t = useT();
  return (
    <View style={[styles.thumb, { width: size, height: size, backgroundColor: theme.background }]}>
      {uri ? (
        <Image source={uri} style={{ width: size - 4, height: size - 4 }} contentFit="contain" recyclingKey={recyclingKey} />
      ) : (
        <ThemedText type="small" themeColor="textSecondary" accessibilityLabel={t('thumb.noPicture')}>
          ?
        </ThemedText>
      )}
    </View>
  );
}

/** "Dark Bluish Gray" -> "DBG", "Trans-Clear" -> "TC", "Blue" -> "Blu". */
export function colorCode(name: string): string {
  const words = name.split(/[\s-]+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3);
  return words
    .map((w) => w[0].toUpperCase())
    .join('')
    .slice(0, 4);
}

/** Black or white, whichever reads better on this colour. */
export function inkOn(hex: string): '#000000' | '#ffffff' {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}

/**
 * A colour dot. In colour-blind mode it becomes a labelled tag ("DBG") so the
 * colour can be told apart without seeing it.
 */
export function ColorSwatch({ color, size = 12 }: { color: PartColor; size?: number }) {
  const theme = useTheme();
  const { settings } = useSettings();
  if (settings.colorBlind) {
    return (
      <View
        style={[styles.tag, { backgroundColor: color.hex, borderColor: theme.textSecondary }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <ThemedText style={[styles.tagText, { color: inkOn(color.hex) }]}>{colorCode(color.name)}</ThemedText>
      </View>
    );
  }
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color.hex, borderColor: theme.textSecondary },
        styles.swatch,
        color.isTrans && styles.trans,
      ]}
    />
  );
}

export function ProgressBar({ fraction, style }: { fraction: number; style?: ViewStyle }) {
  const theme = useTheme();
  const pct = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={[styles.track, { backgroundColor: theme.backgroundSelected }, style]}>
      <View style={[styles.fill, { width: `${pct}%` }]} />
    </View>
  );
}

/** A round − or + button with a big touch area. */
export function StepButton({
  label,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  label: '−' | '+';
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: label === '+' ? Accent : theme.backgroundSelected, opacity: disabled ? 0.3 : pressed ? 0.6 : 1 },
      ]}>
      <ThemedText style={[styles.stepText, label === '+' && styles.stepTextPlus]}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: Spacing.two, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  swatch: { borderWidth: StyleSheet.hairlineWidth },
  trans: { opacity: 0.6 },
  tag: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 4, paddingHorizontal: 4, minWidth: 28, alignItems: 'center' },
  tagText: { fontSize: 11, lineHeight: 15, fontWeight: 700 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: Accent, borderRadius: 4 },
  step: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, lineHeight: 26, fontWeight: 700 },
  stepTextPlus: { color: '#ffffff' },
});
