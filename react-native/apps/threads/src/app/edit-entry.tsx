import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { loadEntries, editEntry } from '../lib/db'
import { ENTRY_MAX, textError } from '../lib/model'
import { Banner, Field, Loading, PrimaryButton, Screen, useBack } from '../ui/chrome'

export default function EditEntryScreen() {
  const { id, threadId } = useLocalSearchParams<{ id: string; threadId: string }>()
  const back = useBack()
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!threadId || !id) return
    void loadEntries(threadId).then((result) => {
      if ('error' in result) {
        setError(result.error)
        setReady(true)
        return
      }
      const entry = result.entries.find((item) => item.id === id)
      if (!entry) setError('Log entry not found')
      else setBody(entry.body)
      setReady(true)
    })
  }, [id, threadId])

  async function save() {
    if (!id) return
    const invalid = textError(body, 'A log entry', ENTRY_MAX)
    if (invalid) {
      setError(invalid)
      return
    }
    setSaving(true)
    const message = await editEntry(id, body)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    back()
  }

  return (
    <Screen onBack={back} title="Edit log entry">
      <Banner text={error} />
      {ready ? null : <Loading />}
      <Field label="Note" multiline onChangeText={setBody} value={body} />
      <PrimaryButton disabled={saving || !ready} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
