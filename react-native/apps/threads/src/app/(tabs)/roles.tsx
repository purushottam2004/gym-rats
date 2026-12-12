import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native'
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
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const listed = rolesAlphabetical(roles)

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  async function toggle(id: string, active: boolean) {
    setPending((current) => ({ ...current, [id]: active }))
    setLocalError(null)
    const message = await setRoleActive(id, active)
    if (message) {
      setLocalError(message)
      setPending((current) => {
        const next = { ...current }
        delete next[id]
        return next
      })
      return
    }
    await refresh()
    setPending((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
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
        {listed.map((role) => {
          const active = pending[role.id] ?? role.active
          return (
          <View key={role.id} style={styles.card}>
            <View style={roleTitle.heading}>
              <Text style={roleTitle.name}>{role.name}</Text>
              <Switch
                accessibilityLabel={`${role.name} is ${active ? 'on' : 'off'}`}
                ios_backgroundColor={colors.switchOff}
                onValueChange={(next) => void toggle(role.id, next)}
                thumbColor={colors.card}
                trackColor={{ false: colors.switchOff, true: colors.switchOn }}
                value={active}
              />
            </View>
            <View style={roleTitle.actions}>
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
          )
        })}
        <PrimaryButton label="Add role" onPress={() => router.push('/new-role')} />
        <SecondaryButton label="Sign out" onPress={() => void signOut()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const roleTitle = {
  heading: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
  },
  name: { flex: 1, fontSize: 17, fontWeight: '700' as const, color: colors.ink },
  actions: { flexDirection: 'row' as const, gap: 16, marginTop: 4 },
  link: { color: colors.ink, fontWeight: '600' as const },
  danger: { color: colors.danger, fontWeight: '600' as const },
}
