import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { FORGE_PAGE } from './forgeLoginModel'

const INK = '#fafaf9'
const MUTED = '#a8a29e'
const QUIET = '#78716c'
const LINE = '#44403c'
const LIFTED = '#292524'
const DANGER = '#f87171'

type Props = {
  onSetPassword: (password: string) => Promise<string | null>
}

export function ForgeSetPassword({ onSetPassword }: Props) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    setLoading(true)
    setError(null)
    if (password.length < 6) {
      setError('Use at least 6 characters.')
      setLoading(false)
      return
    }
    if (password !== confirm) {
      setError('Those passwords do not match.')
      setLoading(false)
      return
    }
    try {
      const message = await onSetPassword(password)
      if (message) setError(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.page}
    >
      <View style={styles.card}>
        <Text style={styles.mark}>Forge</Text>
        <Text style={styles.lead}>Choose a new password for your account.</Text>
        <Text style={styles.label}>New password</Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setPassword}
          onSubmitEditing={() => undefined}
          placeholder="New password"
          placeholderTextColor={QUIET}
          returnKeyType="next"
          secureTextEntry
          style={styles.input}
          textContentType="newPassword"
          value={password}
        />
        <Text style={styles.label}>Confirm password</Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setConfirm}
          onSubmitEditing={() => void handleSubmit()}
          placeholder="Confirm password"
          placeholderTextColor={QUIET}
          returnKeyType="go"
          secureTextEntry
          style={styles.input}
          textContentType="newPassword"
          value={confirm}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading }}
          disabled={loading}
          onPress={() => void handleSubmit()}
          style={[styles.button, loading && styles.buttonDisabled]}
        >
          <Text style={styles.buttonText}>{loading ? 'Saving…' : 'Save password'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: FORGE_PAGE,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  mark: {
    color: INK,
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  lead: {
    marginTop: 8,
    marginBottom: 24,
    color: MUTED,
    fontSize: 15,
    lineHeight: 21,
  },
  label: {
    marginTop: 4,
    color: MUTED,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    marginTop: 6,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: LIFTED,
    borderWidth: 1,
    borderColor: LINE,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 17,
    color: INK,
  },
  error: {
    color: DANGER,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  button: {
    marginTop: 4,
    borderRadius: 14,
    backgroundColor: INK,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    color: FORGE_PAGE,
    fontSize: 17,
    fontWeight: '600',
  },
})
