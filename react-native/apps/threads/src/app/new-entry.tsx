import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { useThreads } from '../data/ThreadsProvider'
import { addEntry } from '../lib/db'
import { ENTRY_MAX, textError } from '../lib/model'
import { Banner, Field, PrimaryButton, Screen } from '../ui/chrome'

export default function NewEntryScreen() {
  const { threadId } = useLocalSearchParams<{ threadId: string }>()
  const router = useRouter()
  const { refresh } = useThreads()
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!threadId) return
    const invalid = textError(body, 'A log entry', ENTRY_MAX)
    if (invalid) {
      setError(invalid)
      return
    }
    setSaving(true)
    const message = await addEntry(threadId, body)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  return (
    <Screen>
      <Banner text={error} />
      <Field label="Note" multiline onChangeText={setBody} value={body} />
      <PrimaryButton disabled={saving} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
