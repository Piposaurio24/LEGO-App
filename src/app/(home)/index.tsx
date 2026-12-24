import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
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
  // Picking sets to sort together from one pile; null when not picking.
  const [picked, setPicked] = useState<string[] | null>(null);

  // The scan screen comes back here with a new `type` value when the number has to be typed.
  const { type } = useLocalSearchParams<{ type?: string }>();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!type) return;
    // iOS ignores the keyboard request until the screen has finished sliding in.
    const id = setTimeout(() => inputRef.current?.focus(), 500);
    return () => clearTimeout(id);
  }, [type]);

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
        setPicked((p) => (p && list.length >= 2 ? p.filter((n) => list.some((s) => s.setNum === n)) : null));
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

  function togglePicked(setNum: string) {
    setPicked((p) => (p ? (p.includes(setNum) ? p.filter((n) => n !== setNum) : [...p, setNum]) : p));
  }

  function openCombined() {
    if (!picked || picked.length < 2) return;
    // Keep the saved list's order, so the same pick always fills sets in the same order.
    const sets = saved.map((s) => s.setNum).filter((n) => picked.includes(n));
    setPicked(null);
    router.push({ pathname: '/combo', params: { sets: sets.join(',') } });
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
            ref={inputRef}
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

        <Pressable
          onPress={() => router.push('/scan')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.outlined, { borderColor: Accent, opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText type="smallBold" style={{ color: Accent }}>
            {t('home.scanBarcode')}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('home.scanHelp')}
          </ThemedText>
        </Pressable>

        {saved.length > 0 && (
          <View style={styles.saved}>
            <ThemedText type="smallBold">{picked ? t('home.pickSets') : t('home.saved')}</ThemedText>
            {saved.map((s) => (
              <Pressable
                key={s.setNum}
                onPress={() =>
                  picked
                    ? togglePicked(s.setNum)
                    : router.push({ pathname: '/set/[setNum]', params: { setNum: s.setNum } })
                }
                onLongPress={picked ? undefined : () => confirmRemove(s)}
                accessibilityRole={picked ? 'checkbox' : 'button'}
                accessibilityState={picked ? { checked: picked.includes(s.setNum) } : undefined}
                accessibilityHint={picked ? undefined : t('home.longPressHint')}>
                {({ pressed }) => (
                  <ThemedView type="backgroundElement" style={[styles.savedRow, { opacity: pressed ? 0.7 : 1 }]}>
                    {picked && (
                      <View
                        style={[
                          styles.check,
                          { borderColor: Accent },
                          picked.includes(s.setNum) && { backgroundColor: Accent },
                        ]}>
                        {picked.includes(s.setNum) && <ThemedText style={styles.checkMark}>✓</ThemedText>}
                      </View>
                    )}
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
            {saved.length >= 2 &&
              (picked ? (
                <View style={styles.pickActions}>
                  <Pressable
                    onPress={openCombined}
                    disabled={picked.length < 2}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: picked.length < 2 }}
                    style={({ pressed }) => [
                      styles.button,
                      styles.flex,
                      { opacity: picked.length < 2 ? 0.4 : pressed ? 0.7 : 1 },
                    ]}>
                    <ThemedText style={styles.buttonText}>
                      {picked.length < 2 ? t('home.pickTwo') : t('home.openCombined', { n: picked.length })}
                    </ThemedText>
                  </Pressable>
                  <Pressable onPress={() => setPicked(null)} accessibilityRole="button" style={styles.textButton}>
                    <ThemedText type="smallBold">{t('common.cancel')}</ThemedText>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => setPicked([])}
                  accessibilityRole="button"
                  accessibilityHint={t('home.combineHelp')}
                  style={({ pressed }) => [styles.outlined, { borderColor: Accent, opacity: pressed ? 0.7 : 1 }]}>
                  <ThemedText type="smallBold" style={{ color: Accent }}>
                    {t('home.combine')}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('home.combineHelp')}
                  </ThemedText>
                </Pressable>
              ))}
          </View>
        )}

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
  saved: { gap: Spacing.two },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.two, borderRadius: Spacing.three },
  savedThumb: { width: 64, height: 48, borderRadius: Spacing.two, overflow: 'hidden' },
  savedImg: { width: '100%', height: '100%' },
  savedText: { flex: 1, gap: Spacing.half },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: '#ffffff', fontWeight: 700, lineHeight: 20 },
  pickActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  textButton: { paddingVertical: Spacing.three, paddingHorizontal: Spacing.three },
  outlined: { borderWidth: 1.5, borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.half },
});
