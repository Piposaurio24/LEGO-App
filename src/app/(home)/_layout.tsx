import { Stack } from 'expo-router';

import { useT } from '@/hooks/use-settings';

export default function HomeLayout() {
  const t = useT();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('home.title') }} />
      <Stack.Screen name="scan" options={{ title: t('home.scanBarcode') }} />
      <Stack.Screen name="set/[setNum]/index" options={{ title: t('set.title') }} />
      <Stack.Screen name="set/[setNum]/find" options={{ title: t('find.title') }} />
      <Stack.Screen name="combo/index" options={{ title: t('home.combine') }} />
      <Stack.Screen name="combo/find" options={{ title: t('find.title') }} />
    </Stack>
  );
}
