import { createElement } from 'react'

type Props = {
  type: 'date' | 'time'
  /** YYYY-MM-DD for a date, HH:MM for a time. */
  value: string
  onChange: (next: string) => void
  /** Read by screen readers. */
  label: string
}

type PickerElement = { showPicker?: () => void }

/**
 * Web only. An invisible date or time input laid over a field, so the tap lands on the input itself
 * and the browser opens its own picker. iOS ignores showPicker() and click() on a hidden input.
 */
export function WebPickerInput({ type, value, onChange, label }: Props) {
  return createElement('input', {
    type,
    value,
    'aria-label': label,
    onChange: (event: { target: { value: string } }) => {
      if (event.target.value) onChange(event.target.value)
    },
    // Desktop browsers only open from their small icon unless asked.
    onClick: (event: { currentTarget: PickerElement }) => {
      try {
        event.currentTarget.showPicker?.()
      } catch {
        // The input still takes focus and can be typed into.
      }
    },
    style: inputStyle,
  })
}

const inputStyle = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  boxSizing: 'border-box' as const,
  opacity: 0,
  border: 'none',
  padding: 0,
  margin: 0,
  cursor: 'pointer',
  // Below 16px, iOS zooms the page when the input takes focus.
  fontSize: 16,
}
