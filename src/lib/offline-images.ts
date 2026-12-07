// Downloads a set's pictures into expo-image's disk cache so the checklist
// shows thumbnails offline. iOS drops cached images not viewed for a week,
// so this also runs each time a saved set is opened, which refreshes them.
import { Image } from 'expo-image';

import type { SetManifest } from './parts';

export function imageUrls(m: SetManifest): string[] {
  const urls = new Set<string>();
  if (m.imageUrl) urls.add(m.imageUrl);
  for (const l of m.parts) if (l.imageUrl) urls.add(l.imageUrl);
  return [...urls];
}

/** Fire and forget: resolves true when every picture is cached, false otherwise. Never throws. */
export async function prefetchSetImages(m: SetManifest): Promise<boolean> {
  const urls = imageUrls(m);
  if (urls.length === 0) return true;
  try {
    return await Image.prefetch(urls, 'disk');
  } catch {
    return false;
  }
}
