import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { HeaderAddButton } from '../../components/HeaderAddButton'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { RoleAvatar } from '../../components/RoleAvatar'
import { useThreads } from '../../data/ThreadsProvider'
import { setRoleActive, setRolePrimary } from '../../lib/db'
import { liveRoles, rolesAlphabetical } from '../../lib/model'
import { Banner, useChrome } from '../../ui/chrome'

export default function RolesScreen() {
  const { colors, styles } = useChrome()
  const router = useRouter()
  const { roles, error, refresh } = useThreads()
  const [localError, setLocalError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const [primaryBusy, setPrimaryBusy] = useState<string | null>(null)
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

  async function makePrimary(id: string) {
    if (primaryBusy) return
    setPrimaryBusy(id)
    setLocalError(null)
    const message = await setRolePrimary(id)
    if (message) {
      setLocalError(message)
      setPrimaryBusy(null)
      return
    }
    await refresh()
    setPrimaryBusy(null)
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
        <Text style={styles.muted}>
          Turn roles on for the Threads list. Tap the star on an active role to show it on the
          Dynamic Island.
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl onRefresh={() => void pull()} refreshing={refreshing} />}
      >
        <Banner text={localError ?? error} />
        {listed.length === 0 ? <Text style={styles.muted}>Add a role to start a thread.</Text> : null}
        {listed.map((role) => {
          const active = pending[role.id] ?? role.active
          const primary = active && role.isPrimary
          return (
            <View key={role.id} style={styles.card}>
              <View style={roleTitle.heading}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/role/${role.id}`)}
                  style={roleTitle.open}
                >
                  <RoleAvatar name={role.name} path={role.imagePath} size={44} />
                  <View style={roleTitle.nameBlock}>
                    <Text style={[roleTitle.name, { color: colors.ink }]}>{role.name}</Text>
                    {primary ? <Text style={[roleTitle.primaryLabel, { color: colors.muted }]}>Primary</Text> : null}
                  </View>
                </Pressable>
                {active ? (
                  <Pressable
                    accessibilityLabel={
                      primary ? `${role.name} is primary` : `Make ${role.name} primary`
                    }
                    accessibilityRole="button"
                    accessibilityState={{ selected: primary, disabled: primary || primaryBusy === role.id }}
                    disabled={primary || primaryBusy === role.id}
                    hitSlop={6}
                    onPress={() => void makePrimary(role.id)}
                    style={roleTitle.starHit}
                  >
                    <StarIcon
                      color={primary ? colors.ink : colors.muted}
                      filled={primary}
                    />
                  </Pressable>
                ) : null}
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

function StarIcon({ color, filled }: { color: string; filled: boolean }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5l2.6 5.27 5.82.85-4.21 4.1 1 5.78L12 16.9l-5.21 2.74 1-5.78-4.21-4.1 5.82-.85L12 3.5z"
        stroke={color}
        strokeWidth={1.75}
        strokeLinejoin="round"
        fill={filled ? color : 'none'}
      />
    </Svg>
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
    gap: 10,
  },
  open: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
  },
  nameBlock: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '700' as const },
  primaryLabel: { fontSize: 13, fontWeight: '600' as const },
  starHit: {
    width: 32,
    height: 32,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
}
