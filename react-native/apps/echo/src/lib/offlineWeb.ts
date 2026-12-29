import { Platform } from 'react-native'

/** Website only: register the worker that lets the page open without internet. */
export function registerOfflineWeb(): void {
  if (__DEV__ || Platform.OS !== 'web') return
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker.register('/sw.js').catch(() => {})
  // Ask the browser not to clear saved lifts when space runs low.
  void navigator.storage?.persist?.().catch(() => {})
}

/**
 * Website only: puts a lift picture where the worker looks for it. Writing it
 * here also covers the first visit, before the worker controls the page.
 */
export async function savePictureForWeb(url: string): Promise<void> {
  if (typeof caches === 'undefined') return
  try {
    const cache = await caches.open('echo-offline-v1')
    if (!(await cache.match(url))) await cache.add(url)
  } catch {
    // The picture is just missing offline.
  }
}
