import { useState } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { getHello, type HelloResponse } from '@rn/api'

export function HelloButton() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<HelloResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handlePress() {
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      setResult(await getHello())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        disabled={loading}
        onPress={() => void handlePress()}
        style={[styles.button, loading && styles.buttonDisabled]}
      >
        <Text style={styles.buttonText}>{loading ? 'Calling…' : 'Hello'}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {result ? <Text style={styles.result}>{JSON.stringify(result, null, 2)}</Text> : null}
    </>
  )
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    backgroundColor: '#1c1917',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  error: {
    marginTop: 8,
    color: '#b42318',
  },
  result: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e7e0d6',
    fontFamily: 'ui-monospace',
    fontSize: 13,
    color: '#1c1917',
  },
})
