import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useLayoutEffect, useState } from 'react'
import { Pressable, Text } from 'react-native'
import { useThreads } from '../data/ThreadsProvider'
import { createThread } from '../lib/db'
import { ENTRY_MAX, NAME_MAX, assignableRoles, liveRoles, textError } from '../lib/model'
import { Banner, Field, PrimaryButton, Screen, useChrome } from '../ui/chrome'

export default function NewThreadScreen() {
  const { parentId } = useLocalSearchParams<{ parentId?: string }>()
  const { colors } = useChrome()
  const router = useRouter()
  const navigation = useNavigation()
  const { roles, threads } = useThreads()
  const parent = parentId ? threads.find((thread) => thread.id === parentId) : undefined
  const inherited = parent
    ? parent.roleIds
    : parentId
      ? []
      : liveRoles(roles)
          .filter((role) => role.active)
          .map((role) => role.id)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [selected, setSelected] = useState<string[] | null>(null)
  const chosen = selected ?? inherited

  useLayoutEffect(() => {
    navigation.setOptions({ title: parent ? 'Add child' : 'Add thread' })
  }, [navigation, parent])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const listed = assignableRoles(roles, chosen)

  function toggle(id: string) {
    setSelected(chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id])
  }

  async function save() {
    if (parentId && !parent) {
      setError('Parent thread not found')
      return
    }
    const invalid = textError(name, 'A thread name', NAME_MAX)
    if (invalid) {
      setError(invalid)
      return
    }
    if (note.trim()) {
      const noteError = textError(note, 'A log entry', ENTRY_MAX)
      if (noteError) {
        setError(noteError)
        return
      }
    }
    if (chosen.length === 0) {
      setError('A thread needs at least one role')
      return
    }
    setSaving(true)
    const result = await createThread({
      name,
      roleIds: chosen,
      parentId: parent?.id ?? null,
      note,
    })
    setSaving(false)
    if ('error' in result) {
      setError(result.error)
      return
    }
    router.replace(`/thread/${result.id}`)
  }

  return (
    <Screen>
      <Banner text={error ?? (!parentId || parent ? null : 'Parent thread not found')} />
      {!parent && liveRoles(roles).every((role) => !role.active) ? (
        <Text style={{ color: colors.muted }}>Turn a role on before adding a thread.</Text>
      ) : null}
      <Field label="Name" onChangeText={setName} value={name} />
      <Field label="First note (optional)" multiline onChangeText={setNote} value={note} />
      <Text style={{ color: colors.ink, fontWeight: '600' }}>Roles</Text>
      {listed.map((role) => {
        const on = chosen.includes(role.id)
        return (
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} key={role.id} onPress={() => toggle(role.id)}>
            <Text style={{ color: colors.ink }}>{on ? '☑' : '☐'} {role.name}</Text>
          </Pressable>
        )
      })}
      <PrimaryButton disabled={saving || Boolean(parentId && !parent)} label="Save" onPress={() => void save()} />
    </Screen>
  )
}
