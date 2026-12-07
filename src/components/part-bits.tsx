// Small pieces shared by the checklist and the find screen.
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Accent, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PartColor } from '@/lib/parts';

export function PartThumb({ uri, size = 56, recyclingKey }: { uri: string | null; size?: number; recyclingKey?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.thumb, { width: size, height: size, backgroundColor: theme.background }]}>
      {uri ? (
        <Image source={uri} style={{ width: size - 4, height: size - 4 }} contentFit="contain" recyclingKey={recyclingKey} />
      ) : (
        <ThemedText type="small" themeColor="textSecondary" accessibilityLabel="No picture">
          ?
        </ThemedText>
      )}
    </View>
  );
}

export function ColorSwatch({ color, size = 12 }: { color: PartColor; size?: number }) {
  const theme = useTheme();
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
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: Accent, borderRadius: 4 },
  step: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, lineHeight: 26, fontWeight: 700 },
  stepTextPlus: { color: '#ffffff' },
});
