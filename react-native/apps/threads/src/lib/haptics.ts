import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

/** The tap felt when a thread is marked done. */
export function doneHaptic(): void {
  if (Platform.OS === 'web') return
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}
