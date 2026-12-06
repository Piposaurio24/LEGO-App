import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, DangerText, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { normalizeSetNum } from '@/lib/parts';
import { listSavedSets, removeSavedSet, type SavedSet } from '@/lib/set-store';

export default function MySetsScreen() {
  const theme = useTheme();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedSet[]>([]);

  // Reload when the screen comes back into view, so a newly opened set shows up.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      listSavedSets().then((list) => live && setSaved(list));
      return () => {
        live = false;
      };
    }, []),
  );

  function confirmRemove(s: SavedSet) {
    Alert.alert(`Remove ${s.name}?`, 'It will be downloaded again next time you open it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => removeSavedSet(s.setNum).then(listSavedSets).then(setSaved),
      },
    ]);
  }

  function open() {
    const setNum = normalizeSetNum(input);
    if (!setNum) {
      setError('Type the number printed on the box, like 31058.');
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
          <ThemedText type="smallBold">Set number</ThemedText>
          <TextInput
            value={input}
            onChangeText={(t) => {
              setInput(t);
              if (error) setError(null);
            }}
            onSubmitEditing={open}
            placeholder="e.g. 31058"
            placeholderTextColor={theme.textSecondary}
            keyboardType="numbers-and-punctuation"
            returnKeyType="go"
            autoCorrect={false}
            autoCapitalize="none"
            maxLength={14}
            accessibilityLabel="Set number"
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
            <ThemedText style={styles.buttonText}>Find parts</ThemedText>
          </Pressable>
          <ThemedText type="small" themeColor="textSecondary">
            The number is printed on the front of the box and the instruction book.
          </ThemedText>
        </ThemedView>

        {saved.length > 0 && (
          <View style={styles.saved}>
            <ThemedText type="smallBold">Saved</ThemedText>
            {saved.map((s) => (
              <Pressable
                key={s.setNum}
                onPress={() => router.push({ pathname: '/set/[setNum]', params: { setNum: s.setNum } })}
                onLongPress={() => confirmRemove(s)}
                accessibilityRole="button"
                accessibilityHint="Long press to remove">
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
                        {s.setNum} · {s.totalPieces} pieces
                      </ThemedText>
                    </View>
                  </ThemedView>
                )}
              </Pressable>
            ))}
          </View>
        )}

        <ThemedView type="backgroundElement" style={[styles.card, styles.disabled]}>
          <ThemedText type="smallBold">Scan box barcode</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Coming soon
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
