import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text } from 'react-native'
import { useThreads } from '../data/ThreadsProvider'
import { setThreadRoles } from '../lib/db'
import { assignableRoles } from '../lib/model'
import { Banner, PrimaryButton, Screen, useChrome } from '../ui/chrome'

export default function ThreadRolesScreen() {
  const { colors } = useChrome()
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { roles, threads, refresh } = useThreads()
  const thread = threads.find((item) => item.id === id)
  const [draft, setDraft] = useState<string[] | null>(null)
  const selected = draft ?? thread?.roleIds ?? []
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function toggle(roleId: string) {
    setDraft(
      selected.includes(roleId) ? selected.filter((item) => item !== roleId) : [...selected, roleId],
    )
  }

  async function save() {
    if (!id) return
    if (selected.length === 0) {
      setError('A thread needs at least one role')
      return
    }
    setSaving(true)
    const message = await setThreadRoles(id, selected)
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
      <Banner text={error ?? (thread ? null : 'Thread not found')} />
      {assignableRoles(roles, selected).map((role) => {
        const on = selected.includes(role.id)
        return (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            key={role.id}
            onPress={() => toggle(role.id)}
          >
            <Text style={{ color: colors.ink }}>
              {on ? '☑' : '☐'} {role.name}
            </Text>
          </Pressable>
        )
      })}
      <PrimaryButton disabled={saving || !thread} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
