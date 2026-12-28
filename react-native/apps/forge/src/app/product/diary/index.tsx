import { Redirect } from 'expo-router'

/** `/product/diary` → notes tab (same entry as standalone Diary `/`). */
export default function DiaryEntryRedirect() {
  return <Redirect href="/product/diary/(tabs)" />
}