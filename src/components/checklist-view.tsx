// The parts checklist: progress, filters, and one row per part.
// Shared by the single-set screen and the several-sets-together screen.
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';

import { ColorSwatch, PartThumb, ProgressBar, StepButton } from '@/components/part-bits';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings, useT } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import {
  colorsInSet,
  filterLines,
  foundOf,
  groupLines,
  progress,
  type PartList,
  type ShowMode,
  type SortMode,
} from '@/lib/checklist';
import type { FoundCounts } from '@/lib/found-store';
import type { PartLine } from '@/lib/parts';

export type ChecklistProps = {
  /** Shown in the navigation bar. */
  title: string;
  /** Small line above the count, e.g. "31058-1 · 2026". */
  kicker: string;
  imageUrl: string | null;
  list: PartList;
  /** null while the counts are loading. */
  found: FoundCounts | null;
  onAdd: (line: PartLine, delta: number) => void;
  onOpen: (line: PartLine) => void;
  /** Optional extra line under a part, e.g. which sets need it. */
  lineNote?: (line: PartLine) => string | undefined;
};

export function ChecklistView({ title, kicker, imageUrl, list, found, onAdd, onOpen, lineNote }: ChecklistProps) {
  const theme = useTheme();
  const t = useT();
  const [show, setShow] = useState<ShowMode>('missing');
  const [sort, setSort] = useState<SortMode>('color');
  const [colorId, setColorId] = useState<number | null>(null);

  const counts = useMemo(() => found ?? {}, [found]);
  const sections = useMemo(
    () => groupLines(filterLines(list.parts, counts, { show, colorId }), sort, t('set.otherCategory')),
    [list.parts, counts, show, colorId, sort, t],
  );
  const colors = useMemo(() => colorsInSet(list, counts), [list, counts]);
  const p = progress(list, counts);
  const allFound = p.found === p.total && p.total > 0;

  if (!found) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title }} />
        <ActivityIndicator />
      </ThemedView>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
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
              {imageUrl && <Image source={imageUrl} style={styles.setImage} contentFit="contain" />}
              <View style={styles.summaryText}>
                <ThemedText type="smallBold">{kicker}</ThemedText>
                <ThemedText type="subtitle" accessibilityLabel={t('set.piecesFoundA11y', { found: p.found, total: p.total })}>
                  {p.found} / {p.total}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('set.piecesFound')}
                </ThemedText>
              </View>
            </View>
            <ProgressBar fraction={p.fraction} />

            <View style={styles.controls}>
              <Segmented
                value={show}
                onChange={setShow}
                options={[
                  ['missing', t('set.missing')],
                  ['all', t('set.all')],
                ]}
              />
              <Segmented
                value={sort}
                onChange={setSort}
                options={[
                  ['color', t('set.byColour')],
                  ['category', t('set.byType')],
                ]}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label={t('set.allColours')} selected={colorId === null} onPress={() => setColorId(null)} />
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
        renderItem={({ item }) => (
          <PartRow line={item} found={foundOf(item, counts)} note={lineNote?.(item)} onAdd={onAdd} onOpen={onOpen} />
        )}
        ListEmptyComponent={
          <ThemedText style={styles.empty} themeColor="textSecondary">
            {allFound
              ? t('set.allFound')
              : show === 'missing' && colorId !== null
                ? t('set.nothingMissingColour')
                : t('set.noParts')}
          </ThemedText>
        }
      />
    </>
  );
}

const PartRow = memo(function PartRow({
  line,
  found,
  note,
  onAdd,
  onOpen,
}: {
  line: PartLine;
  found: number;
  note?: string;
  onAdd: (line: PartLine, delta: number) => void;
  onOpen: (line: PartLine) => void;
}) {
  const t = useT();
  const { colorBlind } = useSettings().settings;
  const done = found >= line.quantity;
  return (
    <Pressable
      onPress={() => onOpen(line)}
      accessibilityRole="button"
      accessibilityLabel={t('row.a11y', { name: line.name, colour: line.color.name, found, qty: line.quantity })}
      accessibilityHint={t('row.hint')}>
      {({ pressed }) => (
        <ThemedView type="backgroundElement" style={[styles.row, { opacity: pressed ? 0.7 : done ? 0.55 : 1 }]}>
          <PartThumb uri={line.imageUrl} recyclingKey={line.key} />
          <View style={styles.rowText}>
            <ThemedText type="small" numberOfLines={2} style={done && colorBlind && styles.struck}>
              {line.name}
            </ThemedText>
            <View style={styles.colorRow}>
              <ColorSwatch color={line.color} />
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {line.color.name}
              </ThemedText>
            </View>
            {note ? (
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {note}
              </ThemedText>
            ) : null}
          </View>
          <ThemedText type="smallBold" style={[styles.count, done && styles.countDone]}>
            {done ? '✓ ' : ''}
            {found}/{line.quantity}
          </ThemedText>
          <StepButton label="−" disabled={found === 0} onPress={() => onAdd(line, -1)} accessibilityLabel={t('row.less', { name: line.name })} />
          <StepButton label="+" disabled={done} onPress={() => onAdd(line, 1)} accessibilityLabel={t('row.more', { name: line.name })} />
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
      style={[styles.chip, { backgroundColor: selected ? Accent : theme.backgroundElement }]}>
      {swatch}
      <ThemedText type="small" style={selected && styles.chipTextSelected}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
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
  struck: { textDecorationLine: 'line-through' },
  empty: { textAlign: 'center', marginTop: Spacing.five },
});
