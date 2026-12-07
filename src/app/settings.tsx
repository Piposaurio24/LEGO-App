import Constants from 'expo-constants';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import type { LanguageSetting } from '@/lib/settings';

export default function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, update, t } = useSettings();

  const languages: [LanguageSetting, string][] = [
    ['system', t('settings.system')],
    ['en', 'English'],
    ['es', 'Español'],
  ];

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + Spacing.four, paddingBottom: insets.bottom + BottomTabInset + Spacing.four },
      ]}>
      <ThemedText type="subtitle">{t('settings.title')}</ThemedText>

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">{t('settings.language')}</ThemedText>
        <View style={styles.options} accessibilityRole="radiogroup">
          {languages.map(([value, label]) => {
            const selected = settings.language === value;
            return (
              <Pressable
                key={value}
                onPress={() => update({ language: value })}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                style={[styles.option, { backgroundColor: selected ? Accent : theme.background }]}>
                <ThemedText type="small" style={selected && styles.optionSelected}>
                  {label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('settings.namesNote')}
        </ThemedText>
      </ThemedView>

      <ThemedView type="backgroundElement" style={styles.card}>
        <View style={styles.switchRow}>
          <ThemedText type="smallBold" style={styles.flex}>
            {t('settings.colourBlind')}
          </ThemedText>
          <Switch
            value={settings.colorBlind}
            onValueChange={(v) => update({ colorBlind: v })}
            accessibilityLabel={t('settings.colourBlind')}
            trackColor={{ true: Accent }}
          />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('settings.colourBlindHelp')}
        </ThemedText>
      </ThemedView>

      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="smallBold">{t('settings.offline')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('settings.offlineHelp')}
        </ThemedText>
      </ThemedView>

      <Pressable
        onPress={() => update({ onboarded: false })}
        accessibilityRole="button"
        style={({ pressed }) => [styles.linkButton, { opacity: pressed ? 0.6 : 1 }]}>
        <ThemedText style={{ color: Accent }}>{t('settings.showIntro')}</ThemedText>
      </Pressable>

      <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
        BrickFinder {Constants.expoConfig?.version ?? ''}
      </ThemedText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  card: { borderRadius: Spacing.four, padding: Spacing.three, gap: Spacing.two },
  options: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
  option: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.three, borderRadius: Spacing.three },
  optionSelected: { color: '#ffffff', fontWeight: 700 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  linkButton: { alignSelf: 'flex-start', paddingVertical: Spacing.two },
  version: { textAlign: 'center' },
});
