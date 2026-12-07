// First-run intro: three short cards, shown over the app until finished or skipped.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import type { StringKey } from '@/i18n/strings';

const PAGES: { icon: string; title: StringKey; body: StringKey }[] = [
  { icon: '#', title: 'intro.1.title', body: 'intro.1.body' },
  { icon: '+', title: 'intro.2.title', body: 'intro.2.body' },
  { icon: '?', title: 'intro.3.title', body: 'intro.3.body' },
];

/** Shows the intro when settings say it hasn't been seen yet. */
export function IntroGate() {
  const { settings, loaded } = useSettings();
  if (!loaded || settings.onboarded) return null;
  return <Intro />;
}

export function Intro() {
  const theme = useTheme();
  const { t, update } = useSettings();
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;
  const p = PAGES[page];
  const finish = () => update({ onboarded: true });

  return (
    <ThemedView style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <SafeAreaView style={styles.safe}>
        <View style={styles.top}>
          {!last && (
            <Pressable onPress={finish} accessibilityRole="button" hitSlop={12}>
              <ThemedText themeColor="textSecondary">{t('intro.skip')}</ThemedText>
            </Pressable>
          )}
        </View>

        <View style={styles.middle}>
          <View style={styles.badge}>
            <ThemedText style={styles.badgeText}>{p.icon}</ThemedText>
          </View>
          <ThemedText type="subtitle" style={styles.center} accessibilityRole="header">
            {t(p.title)}
          </ThemedText>
          <ThemedText style={styles.center} themeColor="textSecondary">
            {t(p.body)}
          </ThemedText>
        </View>

        <View style={styles.dots} accessibilityLabel={`${page + 1} / ${PAGES.length}`}>
          {PAGES.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, { backgroundColor: i === page ? Accent : theme.backgroundSelected }]}
            />
          ))}
        </View>

        <Pressable
          onPress={last ? finish : () => setPage(page + 1)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText style={styles.buttonText}>{last ? t('intro.start') : t('intro.next')}</ThemedText>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, padding: Spacing.four, gap: Spacing.four, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  top: { alignItems: 'flex-end', minHeight: 24 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  badge: { width: 96, height: 96, borderRadius: 48, backgroundColor: Accent, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#ffffff', fontSize: 48, lineHeight: 56, fontWeight: 700 },
  center: { textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
  dot: { width: 8, height: 8, borderRadius: 4 },
  button: { backgroundColor: Accent, borderRadius: Spacing.three, paddingVertical: Spacing.three, alignItems: 'center' },
  buttonText: { color: '#ffffff', fontWeight: 700 },
});
