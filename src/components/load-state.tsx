// Full-screen loading and error states for screens that load sets.
import { Stack } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, Spacing } from '@/constants/theme';
import { useT } from '@/hooks/use-settings';
import type { StringKey } from '@/i18n/strings';
import type { RebrickableErrorKind } from '@/lib/rebrickable';

export function LoadingView({ title, message }: { title: string; message?: string }) {
  return (
    <ThemedView style={styles.center}>
      <Stack.Screen options={{ title }} />
      <ActivityIndicator />
      {message ? (
        <ThemedText type="small" themeColor="textSecondary">
          {message}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

export function ErrorView({
  title,
  kind,
  retryable,
  onRetry,
}: {
  title: string;
  kind: RebrickableErrorKind | 'generic';
  retryable: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  return (
    <ThemedView style={styles.center}>
      <Stack.Screen options={{ title }} />
      <ThemedText style={styles.centerText}>{t(`error.${kind}` as StringKey)}</ThemedText>
      {retryable && (
        <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retry}>
          <ThemedText style={styles.retryText}>{t('common.tryAgain')}</ThemedText>
        </Pressable>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  centerText: { textAlign: 'center' },
  retry: { backgroundColor: Accent, borderRadius: Spacing.three, paddingVertical: Spacing.two, paddingHorizontal: Spacing.four },
  retryText: { color: '#ffffff', fontWeight: 700 },
});
