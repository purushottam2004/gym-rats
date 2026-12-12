import { useMemo, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@rn/auth'
import { useChrome } from '../ui/chrome'

export default function LoginScreen() {
  const { signIn } = useAuth()
  const { colors } = useChrome()
  const styles = useMemo(
    () =>
      StyleSheet.create({
        page: { flex: 1, backgroundColor: colors.page },
        fill: { flex: 1 },
        block: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 12 },
        mark: { fontSize: 36, fontWeight: '700', color: colors.ink },
        lead: { fontSize: 16, color: colors.muted, marginBottom: 8 },
        card: {
          backgroundColor: colors.card,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.line,
          padding: 16,
          gap: 8,
        },
        label: { fontSize: 13, fontWeight: '600', color: colors.label },
        input: {
          borderWidth: 1,
          borderColor: colors.lineStrong,
          borderRadius: 8,
          paddingHorizontal: 12,
          paddingVertical: 10,
          fontSize: 16,
          color: colors.ink,
          backgroundColor: colors.card,
          marginBottom: 8,
        },
        error: { color: colors.danger, marginBottom: 4 },
        button: {
          marginTop: 4,
          backgroundColor: colors.button,
          borderRadius: 8,
          paddingVertical: 12,
          alignItems: 'center' as const,
        },
        buttonDisabled: { opacity: 0.6 },
        buttonText: { color: colors.buttonText, fontWeight: '600' as const, fontSize: 16 },
      }),
    [colors],
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSignIn() {
    setLoading(true)
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter the email and password you were given.')
      setLoading(false)
      return
    }
    try {
      const message = await signIn(email.trim(), password)
      if (message) setError(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.fill}
      >
        <View style={styles.block}>
          <Text style={styles.mark}>Assets</Text>
          <Text style={styles.lead}>Sign in with the email and password you were given.</Text>
          <View style={styles.card}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder="you@email.com"
              placeholderTextColor={colors.muted}
              style={styles.input}
              textContentType="username"
              value={email}
            />
            <Text style={styles.label}>Password</Text>
            <TextInput
              autoCapitalize="none"
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.muted}
              secureTextEntry
              style={styles.input}
              textContentType="password"
              value={password}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => void handleSignIn()}
              style={[styles.button, loading && styles.buttonDisabled]}
            >
              <Text style={styles.buttonText}>{loading ? 'Signing in…' : 'Sign in'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
