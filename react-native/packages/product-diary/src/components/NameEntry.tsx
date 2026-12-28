import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useTheme } from '../theme/ThemeProvider'

/** A one-line field with a button, for naming workspaces. */
export function NameEntry({
  placeholder,
  initial = '',
  action = 'Add',
  onSubmit,
}: {
  placeholder: string
  initial?: string
  action?: string
  onSubmit: (name: string) => Promise<boolean>
}) {
  const { colors } = useTheme()
  const [name, setName] = useState(initial)
  const [saving, setSaving] = useState(false)
  const ready = name.trim().length > 0 && !saving

  async function submit() {
    if (!ready) return
    setSaving(true)
    const saved = await onSubmit(name.trim())
    setSaving(false)
    if (saved) setName('')
  }

  return (
    <View style={styles.row}>
      <TextInput
        autoFocus
        onChangeText={setName}
        onSubmitEditing={() => void submit()}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        returnKeyType="done"
        style={[
          styles.input,
          { color: colors.ink, borderColor: colors.line, backgroundColor: colors.card },
        ]}
        value={name}
      />
      <Pressable
        accessibilityRole="button"
        disabled={!ready}
        onPress={() => void submit()}
        style={[styles.button, { backgroundColor: colors.button, opacity: ready ? 1 : 0.4 }]}
      >
        <Text style={{ color: colors.buttonText, fontWeight: '600' }}>{action}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, minHeight: 42 },
  button: { borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' },
})
