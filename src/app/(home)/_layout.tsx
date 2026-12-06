import { Stack } from 'expo-router';

export default function HomeLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'My sets' }} />
      <Stack.Screen name="set/[setNum]" options={{ title: 'Set' }} />
    </Stack>
  );
}
