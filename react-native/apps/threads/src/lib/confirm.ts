import { askConfirm } from '@rn/ui'
import { Alert, Platform } from 'react-native'

/** A message the user has to see even when the screen is scrolled. */
export function notify(title: string, message: string): void {
  if (Platform.OS !== 'web') Alert.alert(title, message)
  else if (!askConfirm({ title, message, cancelLabel: null })) window.alert(`${title}\n\n${message}`)
}

export function confirmDelete(title: string, message: string, confirmLabel = 'Delete'): Promise<boolean> {
  if (Platform.OS === 'web') {
    return (
      askConfirm({ title, message, confirmLabel }) ??
      Promise.resolve(window.confirm(`${title}\n\n${message}`))
    )
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ])
  })
}
