import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';

import { ColorSwatch, PartThumb, ProgressBar, StepButton } from '@/components/part-bits';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';
import { useFoundCounts } from '@/hooks/use-found-counts';
import { useSetManifest } from '@/hooks/use-set-manifest';
import { useTheme } from '@/hooks/use-theme';
import {
  colorsInSet,
  filterLines,
  foundOf,
  groupLines,
  progress,
  type ShowMode,
  type SortMode,
} from '@/lib/checklist';
import type { PartLine, SetManifest } from '@/lib/parts';

export default function SetScreen() {
  const { setNum } = useLocalSearchParams<{ setNum: string }>();
  const { state, retry } = useSetManifest(setNum);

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

  return <Checklist manifest={state.manifest} />;
}

function Checklist({ manifest: m }: { manifest: SetManifest }) {
  const theme = useTheme();
  const { found, add } = useFoundCounts(m.setNum);
  const [show, setShow] = useState<ShowMode>('missing');
  const [sort, setSort] = useState<SortMode>('color');
  const [colorId, setColorId] = useState<number | null>(null);

  const counts = useMemo(() => found ?? {}, [found]);
  const sections = useMemo(
    () => groupLines(filterLines(m.parts, counts, { show, colorId }), sort),
    [m.parts, counts, show, colorId, sort],
  );
  const colors = useMemo(() => colorsInSet(m, counts), [m, counts]);
  const p = progress(m, counts);
  const allFound = p.found === p.total && p.total > 0;

  if (!found) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: m.name }} />
        <ActivityIndicator />
      </ThemedView>
    );
  }

  const openFind = (line: PartLine) =>
    router.push({ pathname: '/set/[setNum]/find', params: { setNum: m.setNum, part: line.key } });

  return (
    <>
      <Stack.Screen options={{ title: m.name }} />
      <SectionList
        style={{ backgroundColor: theme.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        sections={sections}
        keyExtractor={(l) => l.key}
        stickySectionHeadersEnabled={false}
        initialNumToRender={20}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.summary}>
              {m.imageUrl && <Image source={m.imageUrl} style={styles.setImage} contentFit="contain" />}
              <View style={styles.summaryText}>
                <ThemedText type="smallBold">
                  {m.setNum} · {m.year}
                </ThemedText>
                <ThemedText type="subtitle" accessibilityLabel={`${p.found} of ${p.total} pieces found`}>
                  {p.found} / {p.total}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  pieces found
                </ThemedText>
              </View>
            </View>
            <ProgressBar fraction={p.fraction} />

            <View style={styles.controls}>
              <Segmented
                value={show}
                onChange={setShow}
                options={[
                  ['missing', 'Missing'],
                  ['all', 'All'],
                ]}
              />
              <Segmented
                value={sort}
                onChange={setSort}
                options={[
                  ['color', 'By colour'],
                  ['category', 'By type'],
                ]}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label="All colours" selected={colorId === null} onPress={() => setColorId(null)} />
              {colors.map((c) => (
                <Chip
                  key={c.id}
                  label={`${c.name} ${show === 'missing' ? c.missing : c.total}`}
                  swatch={<ColorSwatch color={c} />}
                  selected={colorId === c.id}
                  onPress={() => setColorId(colorId === c.id ? null : c.id)}
                />
              ))}
            </ScrollView>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionHeader}>
            {section.title}
          </ThemedText>
        )}
        renderItem={({ item }) => <PartRow line={item} found={foundOf(item, counts)} onAdd={add} onOpen={openFind} />}
        ListEmptyComponent={
          <ThemedText style={styles.empty} themeColor="textSecondary">
            {allFound
              ? 'Every piece found. Happy building!'
              : show === 'missing' && colorId !== null
                ? 'Nothing missing in this colour.'
                : 'No parts to show.'}
          </ThemedText>
        }
      />
    </>
  );
}

const PartRow = memo(function PartRow({
  line,
  found,
  onAdd,
  onOpen,
}: {
  line: PartLine;
  found: number;
  onAdd: (line: PartLine, delta: number) => void;
  onOpen: (line: PartLine) => void;
}) {
  const done = found >= line.quantity;
  return (
    <Pressable
      onPress={() => onOpen(line)}
      accessibilityRole="button"
      accessibilityLabel={`${line.name}, ${line.color.name}, ${found} of ${line.quantity} found`}
      accessibilityHint="Opens the part so you can find it with the camera">
      {({ pressed }) => (
        <ThemedView type="backgroundElement" style={[styles.row, { opacity: pressed ? 0.7 : done ? 0.55 : 1 }]}>
          <PartThumb uri={line.imageUrl} recyclingKey={line.key} />
          <View style={styles.rowText}>
            <ThemedText type="small" numberOfLines={2}>
              {line.name}
            </ThemedText>
            <View style={styles.colorRow}>
              <ColorSwatch color={line.color} />
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {line.color.name}
              </ThemedText>
            </View>
          </View>
          <ThemedText type="smallBold" style={[styles.count, done && styles.countDone]}>
            {done ? '✓ ' : ''}
            {found}/{line.quantity}
          </ThemedText>
          <StepButton label="−" disabled={found === 0} onPress={() => onAdd(line, -1)} accessibilityLabel={`One less ${line.name}`} />
          <StepButton label="+" disabled={done} onPress={() => onAdd(line, 1)} accessibilityLabel={`Found one ${line.name}`} />
        </ThemedView>
      )}
    </Pressable>
  );
});

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
}) {
  const theme = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.backgroundElement }]} accessibilityRole="tablist">
      {options.map(([v, label]) => (
        <Pressable
          key={v}
          onPress={() => onChange(v)}
          accessibilityRole="tab"
          accessibilityState={{ selected: v === value }}
          style={[styles.segment, v === value && { backgroundColor: theme.background }]}>
          <ThemedText type={v === value ? 'smallBold' : 'small'}>{label}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

function Chip({
  label,
  swatch,
  selected,
  onPress,
}: {
  label: string;
  swatch?: ReactNode;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { backgroundColor: selected ? Accent : theme.backgroundElement },
      ]}>
      {swatch}
      <ThemedText type="small" style={selected && styles.chipTextSelected}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  centerText: { textAlign: 'center' },
  retry: { backgroundColor: Accent, borderRadius: Spacing.three, paddingVertical: Spacing.two, paddingHorizontal: Spacing.four },
  retryText: { color: '#ffffff', fontWeight: 700 },
  list: { padding: Spacing.three, gap: Spacing.two, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  header: { gap: Spacing.three, marginBottom: Spacing.one },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  summaryText: { flex: 1 },
  setImage: { width: 120, height: 90 },
  controls: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
  segmented: { flexDirection: 'row', borderRadius: Spacing.three, padding: Spacing.half },
  segment: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.three, borderRadius: Spacing.three - 2 },
  chips: { gap: Spacing.two, paddingVertical: Spacing.half },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
  },
  chipTextSelected: { color: '#ffffff', fontWeight: 700 },
  sectionHeader: { marginTop: Spacing.two, textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.two, borderRadius: Spacing.three },
  rowText: { flex: 1, gap: Spacing.half },
  colorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  count: { minWidth: 44, textAlign: 'right' },
  countDone: { color: '#1E8E3E' },
  empty: { textAlign: 'center', marginTop: Spacing.five },
});
