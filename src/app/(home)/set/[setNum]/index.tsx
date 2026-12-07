import { router, useLocalSearchParams } from 'expo-router';

import { ChecklistView } from '@/components/checklist-view';
import { ErrorView, LoadingView } from '@/components/load-state';
import { useFoundCounts } from '@/hooks/use-found-counts';
import { useSetManifest } from '@/hooks/use-set-manifest';
import { useT } from '@/hooks/use-settings';
import type { PartLine, SetManifest } from '@/lib/parts';

export default function SetScreen() {
  const { setNum } = useLocalSearchParams<{ setNum: string }>();
  const { state, retry } = useSetManifest(setNum);
  const t = useT();

  if (state.status === 'loading') return <LoadingView title={setNum} message={t('set.loading', { setNum })} />;
  if (state.status === 'error') return <ErrorView title={setNum} {...state} onRetry={retry} />;
  return <Checklist manifest={state.manifest} />;
}

function Checklist({ manifest: m }: { manifest: SetManifest }) {
  const { found, add } = useFoundCounts(m.setNum);
  const openFind = (line: PartLine) =>
    router.push({ pathname: '/set/[setNum]/find', params: { setNum: m.setNum, part: line.key } });
  return (
    <ChecklistView
      title={m.name}
      kicker={`${m.setNum} · ${m.year}`}
      imageUrl={m.imageUrl}
      list={m}
      found={found}
      onAdd={add}
      onOpen={openFind}
    />
  );
}
