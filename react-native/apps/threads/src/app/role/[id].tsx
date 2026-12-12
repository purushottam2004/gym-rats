import * as ImagePicker from 'expo-image-picker'
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useLayoutEffect, useState } from 'react'
import { Pressable, Text } from 'react-native'
import { RoleAvatar } from '../../components/RoleAvatar'
import { useThreads } from '../../data/ThreadsProvider'
import { confirmDelete } from '../../lib/confirm'
import { deleteRole, saveRole, setRoleArchived, setRoleImage, uploadRoleImage } from '../../lib/db'
import {
  DESCRIPTION_MAX,
  NAME_MAX,
  optionalTextError,
  roleIsUsed,
  roleNameTaken,
  textError,
} from '../../lib/model'
import { Banner, Field, PrimaryButton, Screen, SecondaryButton, useChrome } from '../../ui/chrome'

export default function RoleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { styles } = useChrome()
  const navigation = useNavigation()
  const router = useRouter()
  const { roles, threads, refresh } = useThreads()
  const role = roles.find((item) => item.id === id)
  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const [aboutDraft, setAboutDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const name = nameDraft ?? role?.name ?? ''
  const description = aboutDraft ?? role?.description ?? ''

  useLayoutEffect(() => {
    navigation.setOptions({ title: role?.name ?? 'Role' })
  }, [navigation, role?.name])

  async function save() {
    if (!id || !role) return
    const invalid = textError(name, 'A role name', NAME_MAX)
    if (invalid) {
      setError(invalid)
      return
    }
    const aboutError = optionalTextError(description, 'A description', DESCRIPTION_MAX)
    if (aboutError) {
      setError(aboutError)
      return
    }
    if (roleNameTaken(roles, name, id)) {
      setError('You already have a role with that name')
      return
    }
    setSaving(true)
    const message = await saveRole(id, name, description)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    setError(null)
    await refresh()
  }

  async function pickImage() {
    if (!id) return
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      setError('Photo access is needed to set a role image.')
      return
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    })
    if (result.canceled || !result.assets[0]) return
    setSaving(true)
    const uploaded = await uploadRoleImage(id, result.assets[0].uri)
    if ('error' in uploaded) {
      setSaving(false)
      setError(uploaded.error)
      return
    }
    const message = await setRoleImage(id, uploaded.path)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    setError(null)
    await refresh()
  }

  async function archive() {
    if (!id || !role) return
    const next = !role.archived
    setSaving(true)
    const message = await setRoleArchived(id, next)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    if (next) router.back()
  }

  async function remove() {
    if (!id || !role) return
    if (roleIsUsed(threads, id)) {
      setError('This role is still used by a thread')
      return
    }
    const ok = await confirmDelete('Delete role', `Delete ${role.name}?`)
    if (!ok) return
    const message = await deleteRole(id)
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
      {role ? (
        <Pressable
          accessibilityLabel={`Change photo for ${role.name}`}
          accessibilityRole="button"
          onPress={() => void pickImage()}
          style={{ alignSelf: 'stretch', gap: 8 }}
        >
          <RoleAvatar full name={role.name} path={role.imagePath} size={168} />
          <Text style={styles.muted}>{role.imagePath ? 'Change photo' : 'Add photo'}</Text>
        </Pressable>
      ) : null}
      <Field label="Name" onChangeText={setNameDraft} value={name} />
      <Field label="Description" multiline onChangeText={setAboutDraft} value={description} />
      <PrimaryButton disabled={saving || !role} label="Save" onPress={() => void save()} />
      <SecondaryButton
        label={role?.archived ? 'Restore role' : 'Archive role'}
        onPress={() => void archive()}
      />
      <SecondaryButton danger label="Delete role" onPress={() => void remove()} />
    </Screen>
  )
}
