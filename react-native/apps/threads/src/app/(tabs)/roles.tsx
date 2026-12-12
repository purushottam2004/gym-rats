import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { HeaderAddButton } from '../../components/HeaderAddButton'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { RoleAvatar } from '../../components/RoleAvatar'
import { useThreads } from '../../data/ThreadsProvider'
import { setRoleActive } from '../../lib/db'
import { liveRoles, rolesAlphabetical } from '../../lib/model'
import { Banner, useChrome } from '../../ui/chrome'

export default function RolesScreen() {
  const { colors, styles } = useChrome()
  const router = useRouter()
  const { roles, error, refresh } = useThreads()
  const [localError, setLocalError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const listed = rolesAlphabetical(liveRoles(roles))
  const archived = rolesAlphabetical(roles.filter((role) => role.archived))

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

  async function pull() {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        <View style={roleTitle.titleRow}>
          <Text style={styles.title}>Roles</Text>
          <View style={roleTitle.trailing}>
            <HeaderAddButton label="Add role" onPress={() => router.push('/new-role')} />
            <ProfileAvatarButton />
          </View>
        </View>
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
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/role/${role.id}`)}
                  style={roleTitle.open}
                >
                  <RoleAvatar name={role.name} path={role.imagePath} size={44} />
                  <Text style={[roleTitle.name, { color: colors.ink }]}>{role.name}</Text>
                </Pressable>
                <Switch
                  accessibilityLabel={`${role.name} is ${active ? 'on' : 'off'}`}
                  ios_backgroundColor={colors.switchOff}
                  onValueChange={(next) => void toggle(role.id, next)}
                  thumbColor={colors.card}
                  trackColor={{ false: colors.switchOff, true: colors.switchOn }}
                  value={active}
                />
              </View>
            </View>
          )
        })}
        {archived.length > 0 ? <Text style={styles.label}>Archived</Text> : null}
        {archived.map((role) => (
          <Pressable
            accessibilityRole="button"
            key={role.id}
            onPress={() => router.push(`/role/${role.id}`)}
            style={styles.card}
          >
            <View style={roleTitle.heading}>
              <RoleAvatar name={role.name} path={role.imagePath} size={44} />
              <Text style={[roleTitle.name, { color: colors.ink }]}>{role.name}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

const roleTitle = {
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  trailing: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
  },
  heading: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  open: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  name: { flex: 1, fontSize: 17, fontWeight: '700' as const },
}
