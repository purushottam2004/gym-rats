import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { useThreads } from '../data/ThreadsProvider'
import { saveRole } from '../lib/db'
import { NAME_MAX, roleNameTaken, textError } from '../lib/model'
import { Banner, Field, PrimaryButton, Screen } from '../ui/chrome'

export default function RenameRoleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { roles, refresh } = useThreads()
  const role = roles.find((item) => item.id === id)
  const [draft, setDraft] = useState<string | null>(null)
  const name = draft ?? role?.name ?? ''
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!id) return
    const invalid = textError(name, 'A role name', NAME_MAX)
    if (invalid) {
      setError(invalid)
      return
    }
    if (roleNameTaken(roles, name, id)) {
      setError('You already have a role with that name')
      return
    }
    setSaving(true)
    const message = await saveRole(id, name, role?.description ?? '')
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
      <Banner text={error ?? (role ? null : 'Role not found')} />
      <Field label="Name" onChangeText={setDraft} value={name} />
      <PrimaryButton disabled={saving || !role} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
