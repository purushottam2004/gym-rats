import { useEffect, useState, type ComponentRef, type RefObject } from 'react'
import { Keyboard, Platform, type View } from 'react-native'

export type ViewHandle = ComponentRef<typeof View>

/** Whether the keyboard is up, and how much of this view it covers. */
export function useKeyboard(view: RefObject<ViewHandle | null>): { open: boolean; inset: number } {
  const [state, setState] = useState({ open: false, inset: 0 })

  useEffect(() => {
    if (Platform.OS === 'web') return
    const ios = Platform.OS === 'ios'
    const shown = Keyboard.addListener(ios ? 'keyboardWillChangeFrame' : 'keyboardDidShow', (event) => {
      const top = event.endCoordinates.screenY
      view.current?.measureInWindow((_x, y, _width, height) => {
        const inset = Math.max(0, y + height - top)
        // iOS also reports the keyboard sliding away as a frame change.
        setState({ open: !ios || inset > 0, inset })
      })
    })
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setState({ open: false, inset: 0 }),
    )
    return () => {
      shown.remove()
      hidden.remove()
    }
  }, [view])

  return state
}
