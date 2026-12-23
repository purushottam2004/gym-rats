import * as ImagePicker from 'expo-image-picker'
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { EditableBox } from '../../components/EditableBox'
import { ArchiveIcon, HeaderIconButton, RestoreIcon, TrashIcon } from '../../components/Icons'
import { RoleAvatar } from '../../components/RoleAvatar'
import { useThreads } from '../../data/ThreadsProvider'
import { confirmDelete, notify } from '../../lib/confirm'
import { deleteRole, saveRole, setRoleArchived, setRoleImage, uploadRoleImage } from '../../lib/db'
import {
  DESCRIPTION_MAX,
  NAME_MAX,
  optionalTextError,
  roleIsUsed,
  roleNameTaken,
  textError,
} from '../../lib/model'
import { Banner, Screen, useChrome } from '../../ui/chrome'

export default function RoleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, styles } = useChrome()
  const navigation = useNavigation()
  const router = useRouter()
  const { roles, threads, refresh } = useThreads()
  const role = roles.find((item) => item.id === id)
  const [error, setError] = useState<string | null>(null)
  /** Name and description save together, so remember what was last sent and send in order. */
  const sent = useRef<{ name?: string; description?: string }>({})
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  async function saveField(field: 'name' | 'description', value: string): Promise<string | null> {
    if (!id || !role) return 'Role not found'
    const invalid =
      field === 'name'
        ? (textError(value, 'A role name', NAME_MAX) ??
          (roleNameTaken(roles, value, id) ? 'You already have a role with that name' : null))
        : optionalTextError(value, 'A description', DESCRIPTION_MAX)
    if (invalid) return invalid
    const before = sent.current[field]
    sent.current[field] = value
    const next = queue.current.then(() =>
      saveRole(id, sent.current.name ?? role.name, sent.current.description ?? role.description),
    )
    queue.current = next.catch(() => null)
    const message = await next
    if (message) {
      sent.current[field] = before
      return message
    }
    await refresh()
    return null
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
    const uploaded = await uploadRoleImage(id, result.assets[0].uri)
    if ('error' in uploaded) {
      setError(uploaded.error)
      return
    }
    const message = await setRoleImage(id, uploaded.path)
    if (message) {
      setError(message)
      return
    }
    setError(null)
    await refresh()
  }

  const name = role?.name
  const archived = role?.archived ?? false
  const used = id ? roleIsUsed(threads, id) : false

  const archive = useCallback(async () => {
    if (!id) return
    const message = await setRoleArchived(id, !archived)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    if (!archived) router.back()
  }, [id, archived, refresh, router])

  const remove = useCallback(async () => {
    if (!id || !name) return
    if (used) {
      notify('Cannot delete', 'This role is still used by a thread.')
      return
    }
    const ok = await confirmDelete('Delete role', `Delete ${name}?`)
    if (!ok) return
    const message = await deleteRole(id)
    if (message) {
      notify('Cannot delete', message)
      return
    }
    await refresh()
    router.back()
  }, [id, name, used, refresh, router])

  useLayoutEffect(() => {
    navigation.setOptions({
      title: name ?? 'Role',
      headerRight: name
        ? () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <HeaderIconButton
                label={archived ? 'Restore role' : 'Archive role'}
                onPress={() => void archive()}
              >
                {archived ? <RestoreIcon color={colors.ink} /> : <ArchiveIcon color={colors.ink} />}
              </HeaderIconButton>
              <HeaderIconButton label="Delete role" onPress={() => void remove()}>
                <TrashIcon color={colors.danger} />
              </HeaderIconButton>
            </View>
          )
        : undefined,
    })
  }, [navigation, name, archived, colors, archive, remove])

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
      {role ? (
        <>
          <EditableBox label="Name" onSave={(value) => saveField('name', value)} value={role.name} />
          <EditableBox
            label="Description"
            multiline
            onSave={(value) => saveField('description', value)}
            value={role.description}
          />
        </>
      ) : null}
    </Screen>
  )
}
