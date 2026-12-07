// Several sets sorted from one mixed pile, shown as one checklist.
// Found counts stay stored per set, so each set's own progress stays right:
// a found piece goes to the first chosen set that still needs it, and taking
// one back removes it from the last set that has one. Pure, no React.
import type { Translate } from '../i18n/strings';
import type { FoundCounts } from './found-store';
import { normalizeSetNum, type PartLine, type SetManifest } from './parts';

export type SetShare = { setNum: string; quantity: number };

/** One part in one colour across all chosen sets; quantity is the sum. */
export type CombinedLine = PartLine & { perSet: SetShare[] };

export type CombinedManifest = {
  setNums: string[];
  sets: { setNum: string; name: string }[];
  parts: CombinedLine[];
  totalPieces: number;
  colorCount: number;
};

/** Found counts per set: setNum -> part line key -> found. */
export type FoundBySet = Record<string, FoundCounts>;

/** "31058,42678-1, 31058" -> ["31058-1", "42678-1"]: normalized, no repeats, bad ones dropped. */
export function parseSetList(param: string | string[] | undefined): string[] {
  const raw = Array.isArray(param) ? param.join(',') : (param ?? '');
  const out: string[] = [];
  for (const s of raw.split(',')) {
    const n = normalizeSetNum(s);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

/** "31058-1" -> "31058"; other variants keep their suffix. */
export const shortSetNum = (setNum: string) => setNum.replace(/-1$/, '');

/** "Needed by: 31058 ×2, 42678 ×1" */
export function neededByNote(line: CombinedLine, t: Translate): string {
  const list = line.perSet.map((s) => `${shortSetNum(s.setNum)} ×${s.quantity}`).join(', ');
  return t('combo.neededBy', { list });
}

export function combineManifests(manifests: SetManifest[]): CombinedManifest {
  const lines = new Map<string, CombinedLine>();
  for (const m of manifests) {
    for (const l of m.parts) {
      const c = lines.get(l.key);
      if (!c) {
        lines.set(l.key, { ...l, perSet: [{ setNum: m.setNum, quantity: l.quantity }] });
        continue;
      }
      c.quantity += l.quantity;
      c.spares += l.spares;
      c.imageUrl ??= l.imageUrl;
      c.elementId ??= l.elementId;
      c.perSet.push({ setNum: m.setNum, quantity: l.quantity });
    }
  }
  const parts = [...lines.values()].sort(
    (a, b) => a.color.name.localeCompare(b.color.name) || a.name.localeCompare(b.name),
  );
  return {
    setNums: manifests.map((m) => m.setNum),
    sets: manifests.map((m) => ({ setNum: m.setNum, name: m.name })),
    parts,
    totalPieces: parts.reduce((n, l) => n + l.quantity, 0),
    colorCount: new Set(parts.map((l) => l.color.id)).size,
  };
}

const foundIn = (share: SetShare, key: string, bySet: FoundBySet) =>
  Math.min(bySet[share.setNum]?.[key] ?? 0, share.quantity);

/** Found for one combined line: each set counted up to what it needs. */
export function lineFound(line: CombinedLine, bySet: FoundBySet): number {
  return line.perSet.reduce((sum, s) => sum + foundIn(s, line.key, bySet), 0);
}

/** Found counts for the whole combined list. */
export function combinedFound(m: CombinedManifest, bySet: FoundBySet): FoundCounts {
  const out: FoundCounts = {};
  for (const l of m.parts) {
    const n = lineFound(l, bySet);
    if (n > 0) out[l.key] = n;
  }
  return out;
}

/**
 * The per-set writes that bring a combined line to `target` found.
 * Adds go to the first set with room, removals come off the last set first,
 * so sets that are already right are never touched.
 */
export function planFound(
  line: CombinedLine,
  bySet: FoundBySet,
  target: number,
): { setNum: string; count: number }[] {
  const now = line.perSet.map((s) => foundIn(s, line.key, bySet));
  const want = Math.max(0, Math.min(line.quantity, Math.floor(target)));
  let delta = want - now.reduce((a, b) => a + b, 0);
  const next = [...now];
  if (delta > 0) {
    for (let i = 0; i < next.length && delta > 0; i++) {
      const take = Math.min(line.perSet[i].quantity - next[i], delta);
      next[i] += take;
      delta -= take;
    }
  } else {
    for (let i = next.length - 1; i >= 0 && delta < 0; i--) {
      const take = Math.min(next[i], -delta);
      next[i] -= take;
      delta += take;
    }
  }
  return line.perSet
    .map((s, i) => ({ setNum: s.setNum, count: next[i], changed: next[i] !== now[i] }))
    .filter((w) => w.changed)
    .map(({ setNum, count }) => ({ setNum, count }));
}
