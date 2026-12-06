import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSetManifest } from '@/hooks/use-set-manifest';
import { useTheme } from '@/hooks/use-theme';
import type { PartLine } from '@/lib/parts';

// First version of the set screen: shows the parsed manifest.
// Phase 3 turns each row into a checklist row with a found counter.
export default function SetScreen() {
  const { setNum } = useLocalSearchParams<{ setNum: string }>();
  const { state, retry } = useSetManifest(setNum);
  const theme = useTheme();

  if (state.status === 'loading') {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: setNum }} />
        <ActivityIndicator />
        <ThemedText type="small" themeColor="textSecondary">
          Loading parts for {setNum}…
        </ThemedText>
      </ThemedView>
    );
  }

  if (state.status === 'error') {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: setNum }} />
        <ThemedText style={styles.centerText}>{state.message}</ThemedText>
        {state.retryable && (
          <Pressable onPress={retry} accessibilityRole="button" style={styles.retry}>
            <ThemedText style={styles.retryText}>Try again</ThemedText>
          </Pressable>
        )}
      </ThemedView>
    );
  }

  const m = state.manifest;
  return (
    <>
      <Stack.Screen options={{ title: m.name }} />
      <FlatList
        style={{ backgroundColor: theme.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        data={m.parts}
        keyExtractor={(l) => l.key}
        ListHeaderComponent={
          <View style={styles.header}>
            {m.imageUrl && <Image source={m.imageUrl} style={styles.setImage} contentFit="contain" />}
            <ThemedText type="smallBold">
              {m.setNum} · {m.year}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {m.totalPieces} pieces · {m.parts.length} different · {m.colorCount} colours
            </ThemedText>
          </View>
        }
        renderItem={({ item }) => <PartRow line={item} />}
      />
    </>
  );
}

function PartRow({ line }: { line: PartLine }) {
  const theme = useTheme();
  return (
    <ThemedView type="backgroundElement" style={styles.row}>
      <View style={[styles.thumb, { backgroundColor: theme.background }]}>
        {line.imageUrl ? (
          <Image source={line.imageUrl} style={styles.thumbImg} contentFit="contain" recyclingKey={line.key} />
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            ?
          </ThemedText>
        )}
      </View>
      <View style={styles.rowText}>
        <ThemedText type="small" numberOfLines={2}>
          {line.name}
        </ThemedText>
        <View style={styles.colorRow}>
          <View
            style={[
              styles.swatch,
              { backgroundColor: line.color.hex, borderColor: theme.textSecondary },
              line.color.isTrans && styles.trans,
            ]}
          />
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {line.color.name}
          </ThemedText>
        </View>
      </View>
      <ThemedText type="smallBold">×{line.quantity}</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  centerText: { textAlign: 'center' },
  retry: { backgroundColor: Accent, borderRadius: Spacing.three, paddingVertical: Spacing.two, paddingHorizontal: Spacing.four },
  retryText: { color: '#ffffff', fontWeight: 700 },
  list: { padding: Spacing.three, gap: Spacing.two, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  header: { alignItems: 'center', gap: Spacing.one, marginBottom: Spacing.two },
  setImage: { width: '100%', height: 180 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.two, borderRadius: Spacing.three },
  thumb: { width: 56, height: 56, borderRadius: Spacing.two, alignItems: 'center', justifyContent: 'center' },
  thumbImg: { width: 52, height: 52 },
  rowText: { flex: 1, gap: Spacing.half },
  colorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth },
  trans: { opacity: 0.6 },
});
