import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { HeaderAddButton } from '../../components/HeaderAddButton'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { RoleDropdown } from '../../components/RoleDropdown'
import { CheckIcon } from '../../components/Icons'
import { ThreadRow } from '../../components/ThreadRow'
import { useThreads } from '../../data/ThreadsProvider'
import { useThreadStatus } from '../../data/useThreadStatus'
import {
  activeRoles,
  liveRoles,
  primaryRole,
  rolesAlphabetical,
  rolesOnKey,
  threadsEmptyMessage,
  threadsForRoles,
  threadTree,
  tickedRoles,
  type RoleFilter,
  type StatusFilter,
} from '../../lib/model'
import { useChrome } from '../../ui/chrome'

const WORKING_ONLY: StatusFilter = { working: true, done: false }

export default function ThreadsScreen() {
  const { styles } = useChrome()
  const router = useRouter()
  const { ready, error, roles, threads, refresh } = useThreads()
  const [show, setShow] = useState<StatusFilter>(WORKING_ONLY)
  const [refreshing, setRefreshing] = useState(false)
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const { statusError, setStatus } = useThreadStatus()
  const [filter, setFilter] = useState<RoleFilter | null>(null)

  useFocusEffect(
    useCallback(() => {
      setShow(WORKING_ONLY)
      void refresh()
    }, [refresh]),
  )

  // Roles that are on come first, so their ticks show without scrolling.
  const on = activeRoles(roles)
  const listed = [...on, ...rolesAlphabetical(liveRoles(roles).filter((role) => !role.active))]
  const ticked = tickedRoles(roles, filter)
  const matching = threadsForRoles(threads, ticked, show)
  const shown = threadTree(matching, collapsed)
  const empty = threadsEmptyMessage({
    roles,
    tickedCount: ticked.size,
    show,
    shownCount: matching.length,
    doneCount: threadsForRoles(threads, ticked, { working: false, done: true }).length,
  })
  const primary = primaryRole(roles)
  const canAdd = on.length > 0

  function tick(ids: string[]) {
    setFilter({ onKey: rolesOnKey(roles), ids })
  }

  function toggleRole(id: string) {
    tick(ticked.has(id) ? [...ticked].filter((item) => item !== id) : [...ticked, id])
  }

  /** All ticks every role; unticking it goes back to the roles that are on. */
  function toggleAll() {
    if (listed.every((role) => ticked.has(role.id))) setFilter(null)
    else tick(listed.map((role) => role.id))
  }

  function toggle(id: string) {
    setCollapsed((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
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
        <View style={headerStyles.titleRow}>
          <Text style={styles.title}>Threads</Text>
          <View style={headerStyles.trailing}>
            <HeaderAddButton
              disabled={!canAdd}
              label="Add thread"
              onPress={() => router.push('/new-thread')}
            />
            <ProfileAvatarButton />
          </View>
        </View>
        {listed.length > 0 ? (
          <View style={filterStyles.row}>
            <RoleDropdown
              onToggle={toggleRole}
              onToggleAll={toggleAll}
              primaryId={primary?.id ?? null}
              roles={listed}
              ticked={ticked}
            />
            <Tick
              checked={show.working}
              label="Working"
              onPress={() => setShow((current) => ({ ...current, working: !current.working }))}
            />
            <Tick
              checked={show.done}
              label="Done"
              onPress={() => setShow((current) => ({ ...current, done: !current.done }))}
            />
          </View>
        ) : null}
      </View>
      <FlatList
        contentContainerStyle={styles.content}
        data={shown}
        keyExtractor={(item) => item.thread.id}
        ListHeaderComponent={statusError ? <Text style={styles.error}>{statusError}</Text> : undefined}
        ListEmptyComponent={
          ready ? <Text style={styles.muted}>{error ?? empty}</Text> : <Text style={styles.muted}>Loading</Text>
        }
        refreshControl={<RefreshControl onRefresh={() => void pull()} refreshing={refreshing} />}
        renderItem={({ item }) => (
          <ThreadRow
            childCount={item.childCount}
            depth={item.depth}
            expanded={item.expanded}
            onComplete={() => void setStatus(item.thread.id, 'done')}
            onPress={() => router.push(`/thread/${item.thread.id}`)}
            onReopen={() => void setStatus(item.thread.id, 'doing')}
            onToggle={() => toggle(item.thread.id)}
            roles={roles}
            thread={item.thread}
          />
        )}
      />
    </SafeAreaView>
  )
}

function Tick({
  label,
  checked,
  onPress,
}: {
  label: string
  checked: boolean
  onPress: () => void
}) {
  const { colors } = useChrome()
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={onPress}
      style={[
        filterStyles.tick,
        {
          borderColor: checked ? colors.button : colors.lineStrong,
          backgroundColor: checked ? colors.button : colors.card,
        },
      ]}
    >
      {checked ? <CheckIcon color={colors.buttonText} size={14} /> : null}
      <Text style={{ color: checked ? colors.buttonText : colors.ink, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  )
}

const filterStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
})

const headerStyles = {
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
  },
  trailing: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
  },
}
