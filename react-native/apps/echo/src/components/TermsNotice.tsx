import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { acceptTerms, loadTermsAccepted, TERMS_URL } from '../lib/safety'
import { useScreenStyles } from '../theme/ThemeProvider'

/** `needed` is true only once we know this account has not accepted yet. */
export function useTerms(userId: string | null | undefined) {
  const [accepted, setAccepted] = useState<boolean | null>(null)

  useFocusEffect(
    useCallback(() => {
      if (!userId) return
      // If this cannot load, the database still refuses a post without the terms.
      void loadTermsAccepted(userId)
        .then(setAccepted)
        .catch(() => setAccepted(null))
    }, [userId]),
  )

  const accept = useCallback(async () => {
    await acceptTerms()
    setAccepted(true)
  }, [])

  return { needed: accepted === false, accept }
}

export function TermsNotice({ onAccept }: { onAccept: () => Promise<void> }) {
  const screen = useScreenStyles()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function agree() {
    setBusy(true)
    try {
      await onAccept()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ gap: 10 }}>
      <Text style={screen.body}>
        Before you post or comment, agree to the terms of use. Abusive, hateful, sexual, violent or
        illegal content is not allowed.
      </Text>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_URL)}>
        <Text style={screen.addText}>Read the terms of use</Text>
      </Pressable>
      {error ? <Text style={screen.error}>{error}</Text> : null}
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void agree()}
        style={[screen.save, busy && screen.buttonDisabled]}
      >
        <Text style={screen.buttonText}>I agree</Text>
      </Pressable>
    </View>
  )
}
