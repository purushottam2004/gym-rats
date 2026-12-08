import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { useThreads } from '../data/ThreadsProvider'
import { renameThread } from '../lib/db'
import { NAME_MAX, textError } from '../lib/model'
import { Banner, Field, PrimaryButton, Screen, useBack } from '../ui/chrome'

export default function RenameThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const back = useBack()
  const { threads, refresh } = useThreads()
  const thread = threads.find((item) => item.id === id)
  const [draft, setDraft] = useState<string | null>(null)
  const name = draft ?? thread?.name ?? ''
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!id) return
    const invalid = textError(name, 'A thread name', NAME_MAX)
    if (invalid) {
      setError(invalid)
      return
    }
    setSaving(true)
    const message = await renameThread(id, name)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    back()
  }

  return (
    <Screen onBack={back} title="Rename thread">
      <Banner text={error ?? (thread ? null : 'Thread not found')} />
      <Field label="Name" onChangeText={setDraft} value={name} />
      <PrimaryButton disabled={saving || !thread} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
