import { askConfirm } from '@rn/ui'
import { Alert, Platform } from 'react-native'

export function confirmDelete(message: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    const asked = askConfirm({ title: 'Delete', message, confirmLabel: 'Delete' })
    if (asked) void asked.then((ok) => ok && onConfirm())
    else if (window.confirm(message)) onConfirm()
    return
  }
  Alert.alert('Delete', message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ])
}
