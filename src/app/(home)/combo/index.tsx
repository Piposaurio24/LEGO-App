// Several sets sorted from one pile, as one checklist. ?sets=31058-1,42678-1
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { ChecklistView } from '@/components/checklist-view';
import { ErrorView, LoadingView } from '@/components/load-state';
import { useCombinedFound, useCombinedManifest } from '@/hooks/use-combined-sets';
import { useT } from '@/hooks/use-settings';
import { neededByNote, parseSetList, shortSetNum, type CombinedManifest } from '@/lib/combined';
import type { PartLine } from '@/lib/parts';

export default function CombinedScreen() {
  const { sets } = useLocalSearchParams<{ sets: string }>();
  const setNums = useMemo(() => parseSetList(sets), [sets]);
  const { state, retry } = useCombinedManifest(setNums);
  const t = useT();
  const title = t('combo.title', { n: setNums.length });

  if (state.status === 'loading') return <LoadingView title={title} message={t('combo.loading', { n: setNums.length })} />;
  if (state.status === 'error') return <ErrorView title={title} {...state} onRetry={retry} />;
  return <Combined manifest={state.manifest} />;
}

function Combined({ manifest: m }: { manifest: CombinedManifest }) {
  const t = useT();
  const { found, add } = useCombinedFound(m);
  const lines = useMemo(() => new Map(m.parts.map((l) => [l.key, l])), [m]);
  const note = useCallback(
    (l: PartLine) => {
      const c = lines.get(l.key);
      return c ? neededByNote(c, t) : undefined;
    },
    [lines, t],
  );
  const openFind = (line: PartLine) =>
    router.push({ pathname: '/combo/find', params: { sets: m.setNums.join(','), part: line.key } });

  return (
    <ChecklistView
      title={t('combo.title', { n: m.sets.length })}
      kicker={m.setNums.map(shortSetNum).join(' + ')}
      imageUrl={null}
      list={m}
      found={found}
      onAdd={add}
      onOpen={openFind}
      lineNote={note}
    />
  );
}
