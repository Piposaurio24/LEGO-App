import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ProgressBar } from '@/components/part-bits';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, DangerText, MaxContentWidth, Spacing } from '@/constants/theme';
import { useT } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { clearFound, foundTotals } from '@/lib/found-store';
import { normalizeSetNum } from '@/lib/parts';
import { listSavedSets, removeSavedSet, type SavedSet } from '@/lib/set-store';

export default function MySetsScreen() {
  const theme = useTheme();
  const t = useT();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedSet[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>({});

  const reload = useCallback(async () => {
    const [list, t] = await Promise.all([listSavedSets(), foundTotals().catch(() => ({}))]);
    return { list, t };
  }, []);

  // Reload when the screen comes back into view, so a newly opened set shows up.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      reload().then(({ list, t }) => {
        if (!live) return;
        setSaved(list);
        setTotals(t);
      });
      return () => {
        live = false;
      };
    }, [reload]),
  );

  function confirmRemove(s: SavedSet) {
    Alert.alert(t('home.removeTitle', { name: s.name }), t('home.removeBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.remove'),
        style: 'destructive',
        onPress: async () => {
          await Promise.all([removeSavedSet(s.setNum), clearFound(s.setNum).catch(() => {})]);
          const { list, t } = await reload();
          setSaved(list);
          setTotals(t);
        },
      },
    ]);
  }

  function open() {
    const setNum = normalizeSetNum(input);
    if (!setNum) {
      setError(t('home.badNumber'));
      return;
    }
    setError(null);
    router.push({ pathname: '/set/[setNum]', params: { setNum } });
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={[styles.flex, { backgroundColor: theme.background }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">{t('home.setNumber')}</ThemedText>
          <TextInput
            value={input}
            onChangeText={(t) => {
              setInput(t);
              if (error) setError(null);
            }}
            onSubmitEditing={open}
            placeholder={t('home.placeholder')}
            placeholderTextColor={theme.textSecondary}
            keyboardType="numbers-and-punctuation"
            returnKeyType="go"
            autoCorrect={false}
            autoCapitalize="none"
            maxLength={14}
            accessibilityLabel={t('home.setNumber')}
            style={[styles.input, { color: theme.text, backgroundColor: theme.background }]}
          />
          {error && (
            <ThemedText type="small" style={styles.error}>
              {error}
            </ThemedText>
          )}
          <Pressable
            onPress={open}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, { opacity: pressed ? 0.7 : 1 }]}>
            <ThemedText style={styles.buttonText}>{t('home.findParts')}</ThemedText>
          </Pressable>
          <ThemedText type="small" themeColor="textSecondary">
            {t('home.whereNumber')}
          </ThemedText>
        </ThemedView>

        {saved.length > 0 && (
          <View style={styles.saved}>
            <ThemedText type="smallBold">{t('home.saved')}</ThemedText>
            {saved.map((s) => (
              <Pressable
                key={s.setNum}
                onPress={() => router.push({ pathname: '/set/[setNum]', params: { setNum: s.setNum } })}
                onLongPress={() => confirmRemove(s)}
                accessibilityRole="button"
                accessibilityHint={t('home.longPressHint')}>
                {({ pressed }) => (
                  <ThemedView type="backgroundElement" style={[styles.savedRow, { opacity: pressed ? 0.7 : 1 }]}>
                    <View style={[styles.savedThumb, { backgroundColor: theme.background }]}>
                      {s.imageUrl && <Image source={s.imageUrl} style={styles.savedImg} contentFit="contain" />}
                    </View>
                    <View style={styles.savedText}>
                      <ThemedText type="small" numberOfLines={1}>
                        {s.name}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {s.setNum} ·{' '}
                        {totals[s.setNum]
                          ? t('home.foundOf', { found: Math.min(totals[s.setNum], s.totalPieces), total: s.totalPieces })
                          : t('home.notStarted', { total: s.totalPieces })}
                      </ThemedText>
                      <ProgressBar fraction={s.totalPieces ? (totals[s.setNum] ?? 0) / s.totalPieces : 0} />
                    </View>
                  </ThemedView>
                )}
              </Pressable>
            ))}
          </View>
        )}

        <ThemedView type="backgroundElement" style={[styles.card, styles.disabled]}>
          <ThemedText type="smallBold">{t('home.scanBarcode')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('common.comingSoon')}
          </ThemedText>
        </ThemedView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  card: {
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  input: {
    fontSize: 22,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  error: { color: DangerText },
  button: {
    backgroundColor: Accent,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  buttonText: { color: '#ffffff', fontWeight: 700 },
  disabled: { opacity: 0.5 },
  saved: { gap: Spacing.two },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.two, borderRadius: Spacing.three },
  savedThumb: { width: 64, height: 48, borderRadius: Spacing.two, overflow: 'hidden' },
  savedImg: { width: '100%', height: '100%' },
  savedText: { flex: 1, gap: Spacing.half },
});
