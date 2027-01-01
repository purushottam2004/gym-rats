import { useState } from 'react'
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { chromeColors, type ChromeScheme } from './chrome'
import { PRIVACY_URL, type ForgeApp } from './legal'

const APP_NAME: Record<ForgeApp, string> = {
  echo: 'Echo',
  threads: 'Threads',
  assets: 'Assets',
  diary: 'Diary',
  forge: 'Forge',
}

type Props = {
  app: ForgeApp
  scheme: ChromeScheme
  /** Set when someone is signed in. Without it the screen asks for the email too. */
  email?: string | null
  onSignIn: (email: string, password: string) => Promise<string | null>
  onDelete: (password: string) => Promise<string | null>
  onClose: () => void
}

/** Account deletion, used in every app and as the public web page at /delete-account. */
export function DeleteAccount({ app, scheme, email, onSignIn, onDelete, onClose }: Props) {
  const colors = chromeColors(scheme)
  const page = scheme === 'dark' ? '#1c1917' : '#f7f4ef'
  const danger = scheme === 'dark' ? '#f87171' : '#b42318'
  const [typedEmail, setTypedEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ready = Boolean((email || typedEmail.trim()) && password && confirm.trim() === 'DELETE')

  async function submit() {
    if (!ready || busy) return
    setBusy(true)
    setError(null)
    try {
      const failed =
        (email ? null : await onSignIn(typedEmail.trim(), password)) ?? (await onDelete(password))
      if (failed) setError(failed)
      else setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the account.')
    } finally {
      setBusy(false)
    }
  }

  const text = [styles.text, { color: colors.text }]
  const input = [styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.borderSubtle }]

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.page, { backgroundColor: page }]}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: colors.text }]}>Delete your {APP_NAME[app]} account</Text>
        {done ? (
          <>
            <Text style={text}>Your account and its data have been deleted.</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.link}>
              <Text style={[styles.linkText, { color: colors.accent }]}>Done</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={text}>
              You have one account for Echo, Threads, Assets, Diary and Forge. Deleting it removes it,
              and everything you saved in all five, including uploaded pictures and files. This cannot
              be undone.
            </Text>
            <Text style={[styles.note, { color: colors.textMuted }]}>
              What stays, without your name: foods and exercises that others use from the shared
              catalogue, and groups that still have other members.
            </Text>
            {email ? (
              <Text style={text}>Signed in as {email}</Text>
            ) : (
              <TextInput
                accessibilityLabel="Email"
                autoCapitalize="none"
                autoCorrect={false}
                inputMode="email"
                onChangeText={setTypedEmail}
                placeholder="Email"
                placeholderTextColor={colors.textMuted}
                style={input}
                textContentType="username"
                value={typedEmail}
              />
            )}
            <TextInput
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={input}
              textContentType="password"
              value={password}
            />
            <TextInput
              accessibilityLabel="Type DELETE to confirm"
              autoCapitalize="characters"
              autoCorrect={false}
              onChangeText={setConfirm}
              onSubmitEditing={() => void submit()}
              placeholder="Type DELETE to confirm"
              placeholderTextColor={colors.textMuted}
              style={input}
              value={confirm}
            />
            {error ? <Text style={[styles.note, { color: danger }]}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !ready || busy }}
              disabled={!ready || busy}
              onPress={() => void submit()}
              style={[styles.button, { backgroundColor: '#b42318' }, (!ready || busy) && styles.faded]}
            >
              <Text style={styles.buttonText}>{busy ? 'Deleting…' : 'Delete account and data'}</Text>
            </Pressable>
            <View style={styles.links}>
              <Pressable accessibilityRole="button" disabled={busy} onPress={onClose} style={styles.link}>
                <Text style={[styles.linkText, { color: colors.accent }]}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="link"
                onPress={() => void Linking.openURL(PRIVACY_URL[app])}
                style={styles.link}
              >
                <Text style={[styles.linkText, { color: colors.accent }]}>Privacy policy</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center', padding: 24, paddingTop: 72, gap: 12 },
  title: { fontSize: 24, fontWeight: '700' },
  text: { fontSize: 16, lineHeight: 23 },
  note: { fontSize: 14, lineHeight: 20 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 17 },
  button: { borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  faded: { opacity: 0.45 },
  buttonText: { color: '#ffffff', fontSize: 17, fontWeight: '600' },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { paddingVertical: 8 },
  linkText: { fontSize: 16, fontWeight: '600' },
})
