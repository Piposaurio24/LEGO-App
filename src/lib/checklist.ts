// Pure checklist logic: progress, filters, grouping. No React, easy to test.
import { PART_CATEGORIES } from '../data/part-categories';
import type { FoundCounts } from './found-store';
import type { PartColor, PartLine, SetManifest } from './parts';

export type ShowMode = 'missing' | 'all';
export type SortMode = 'color' | 'category';
export type Section = { title: string; data: PartLine[] };
/** What the checklist needs from a set, or from several sets merged. */
export type PartList = Pick<SetManifest, 'parts' | 'totalPieces'>;

/** Found count for a line, never above what the build needs. */
export function foundOf(line: PartLine, found: FoundCounts): number {
  return Math.min(found[line.key] ?? 0, line.quantity);
}

export function isComplete(line: PartLine, found: FoundCounts): boolean {
  return foundOf(line, found) >= line.quantity;
}

export function progress(m: PartList, found: FoundCounts) {
  const done = m.parts.reduce((n, l) => n + foundOf(l, found), 0);
  return { found: done, total: m.totalPieces, fraction: m.totalPieces ? done / m.totalPieces : 0 };
}

/** The colours in a set, most pieces first, with how many are still missing. */
export function colorsInSet(m: PartList, found: FoundCounts): (PartColor & { missing: number; total: number })[] {
  const by = new Map<number, PartColor & { missing: number; total: number }>();
  for (const l of m.parts) {
    const c = by.get(l.color.id) ?? { ...l.color, missing: 0, total: 0 };
    c.total += l.quantity;
    c.missing += l.quantity - foundOf(l, found);
    by.set(l.color.id, c);
  }
  return [...by.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export function filterLines(
  lines: PartLine[],
  found: FoundCounts,
  opts: { show: ShowMode; colorId: number | null },
): PartLine[] {
  return lines.filter(
    (l) => (opts.show === 'all' || !isComplete(l, found)) && (opts.colorId === null || l.color.id === opts.colorId),
  );
}

/** Groups lines into sections by colour or by part category, biggest sections first. */
export function groupLines(lines: PartLine[], sort: SortMode, otherLabel = 'Other'): Section[] {
  const groups = new Map<string, PartLine[]>();
  for (const l of lines) {
    const title = sort === 'color' ? l.color.name : (PART_CATEGORIES[l.categoryId] ?? otherLabel);
    const g = groups.get(title);
    if (g) g.push(l);
    else groups.set(title, [l]);
  }
  const count = (ls: PartLine[]) => ls.reduce((n, l) => n + l.quantity, 0);
  return [...groups.entries()]
    .map(([title, data]) => ({
      title,
      data: [...data].sort(
        (a, b) =>
          (sort === 'color' ? 0 : a.color.name.localeCompare(b.color.name)) || a.name.localeCompare(b.name),
      ),
    }))
    .sort((a, b) => count(b.data) - count(a.data) || a.title.localeCompare(b.title));
}
