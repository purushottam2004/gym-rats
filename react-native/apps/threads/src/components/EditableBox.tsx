import { useEffect, useRef, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { useChrome } from '../ui/chrome'
import { PencilIcon } from './Icons'

/**
 * A boxed value with a pencil in its corner. Tap to edit; leaving the field saves it.
 * `onSave` returns an error message, or null once saved. A refused value stays in the box.
 */
export function EditableBox({
  label,
  value,
  multiline,
  onSave,
}: {
  label: string
  value: string
  multiline?: boolean
  onSave: (value: string) => Promise<string | null>
}) {
  const { colors, styles } = useChrome()
  const [draft, setDraft] = useState<string | null>(null)
  const [focus, setFocus] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Typed but not yet sent, so leaving the screen mid-edit still saves. */
  const unsaved = useRef<string | null>(null)
  const save = useRef(onSave)
  useEffect(() => {
    save.current = onSave
  })
  useEffect(
    () => () => {
      if (unsaved.current != null) void save.current(unsaved.current)
    },
    [],
  )

  async function commit() {
    setFocus(false)
    const next = unsaved.current
    unsaved.current = null
    if (next == null || next === value) {
      setDraft(null)
      setError(null)
      return
    }
    const message = await onSave(next)
    setError(message)
    // Keep a newer edit that started while this one was saving.
    if (!message) setDraft((current) => (current === next ? null : current))
  }

  const editing = focus || draft != null
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {editing ? (
        <TextInput
          autoFocus={focus}
          multiline={multiline}
          onBlur={() => void commit()}
          onChangeText={(text) => {
            unsaved.current = text
            setDraft(text)
          }}
          onFocus={() => {
            setFocus(true)
            // A refused value is retried when the box is left again.
            if (draft != null) unsaved.current = draft
          }}
          placeholderTextColor={colors.muted}
          returnKeyType={multiline ? 'default' : 'done'}
          style={[styles.input, multiline && styles.inputMulti]}
          value={draft ?? value}
        />
      ) : (
        <Pressable
          accessibilityLabel={`Edit ${label.toLowerCase()}`}
          accessibilityRole="button"
          onPress={() => setFocus(true)}
          style={[styles.input, multiline && styles.inputMulti, { paddingRight: 40 }]}
        >
          <Text style={{ color: colors.ink, fontSize: 16 }}>{value}</Text>
          <View pointerEvents="none" style={{ position: 'absolute', top: 10, right: 10 }}>
            <PencilIcon color={colors.muted} size={18} />
          </View>
        </Pressable>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}
