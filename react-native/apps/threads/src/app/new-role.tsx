import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useThreads } from '../data/ThreadsProvider'
import { createRole } from '../lib/db'
import { NAME_MAX, roleNameTaken, textError } from '../lib/model'
import { Banner, Field, PrimaryButton, Screen, useBack } from '../ui/chrome'

export default function NewRoleScreen() {
  const router = useRouter()
  const back = useBack()
  const { roles, refresh } = useThreads()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    const invalid = textError(name, 'A role name', NAME_MAX)
    if (invalid) {
      setError(invalid)
      return
    }
    if (roleNameTaken(roles, name)) {
      setError('You already have a role with that name')
      return
    }
    setSaving(true)
    const message = await createRole(name)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  return (
    <Screen onBack={back} title="Add role">
      <Banner text={error} />
      <Field label="Name" onChangeText={setName} value={name} />
      <PrimaryButton disabled={saving} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
