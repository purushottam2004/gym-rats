import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@rn/auth'
import { useThreads } from '../../data/ThreadsProvider'
import { confirmDelete } from '../../lib/confirm'
import { deleteRole, setRoleActive } from '../../lib/db'
import { roleIsUsed, rolesAlphabetical } from '../../lib/model'
import { Banner, colors, PrimaryButton, SecondaryButton, styles } from '../../ui/chrome'

export default function RolesScreen() {
  const router = useRouter()
  const { signOut } = useAuth()
  const { roles, threads, error, refresh } = useThreads()
  const [localError, setLocalError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const listed = rolesAlphabetical(roles)

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  async function toggle(id: string, active: boolean) {
    setLocalError(null)
    const message = await setRoleActive(id, active)
    if (message) setLocalError(message)
    await refresh()
  }

  async function remove(id: string, name: string) {
    if (roleIsUsed(threads, id)) {
      setLocalError('This role is still used by a thread')
      return
    }
    const ok = await confirmDelete('Delete role', `Delete ${name}?`)
    if (!ok) return
    const message = await deleteRole(id)
    setLocalError(message)
    await refresh()
  }

  async function pull() {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        <Text style={styles.title}>Roles</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl onRefresh={() => void pull()} refreshing={refreshing} />}
      >
        <Banner text={localError ?? error} />
        {listed.length === 0 ? <Text style={styles.muted}>Add a role to start a thread.</Text> : null}
        {listed.map((role) => (
          <View key={role.id} style={styles.card}>
            <Text style={roleTitle.name}>{role.name}</Text>
            <Text style={styles.muted}>{role.active ? 'On' : 'Off'}</Text>
            <View style={roleTitle.actions}>
              <Pressable accessibilityRole="button" onPress={() => void toggle(role.id, !role.active)}>
                <Text style={roleTitle.link}>{role.active ? 'Turn off' : 'Turn on'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/rename-role', params: { id: role.id } })}
              >
                <Text style={roleTitle.link}>Rename</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void remove(role.id, role.name)}>
                <Text style={roleTitle.danger}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <PrimaryButton label="Add role" onPress={() => router.push('/new-role')} />
        <SecondaryButton label="Sign out" onPress={() => void signOut()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const roleTitle = {
  name: { fontSize: 17, fontWeight: '700' as const, color: colors.ink },
  actions: { flexDirection: 'row' as const, gap: 16, marginTop: 8 },
  link: { color: colors.ink, fontWeight: '600' as const },
  danger: { color: colors.danger, fontWeight: '600' as const },
}
