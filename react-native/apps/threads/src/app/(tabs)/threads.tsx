import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { HeaderAddButton } from '../../components/HeaderAddButton'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { ThreadRow } from '../../components/ThreadRow'
import { useThreads } from '../../data/ThreadsProvider'
import { useThreadStatus } from '../../data/useThreadStatus'
import {
  activeRoles,
  primaryRole,
  threadsEmptyMessage,
  threadTree,
  visibleThreads,
} from '../../lib/model'
import { useChrome } from '../../ui/chrome'

export default function ThreadsScreen() {
  const { styles } = useChrome()
  const router = useRouter()
  const { ready, error, roles, threads, refresh } = useThreads()
  const [mode, setMode] = useState<'working' | 'done'>('working')
  const [refreshing, setRefreshing] = useState(false)
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const { statusError, setStatus } = useThreadStatus()

  useFocusEffect(
    useCallback(() => {
      setMode('working')
      void refresh()
    }, [refresh]),
  )

  const working = visibleThreads(threads, roles, 'working')
  const done = visibleThreads(threads, roles, 'done')
  const shown = threadTree(mode === 'done' ? done : working, collapsed)
  const empty = threadsEmptyMessage({
    roles,
    mode,
    workingCount: working.length,
    doneCount: done.length,
  })
  const rolesOn = activeRoles(roles)
  const primary = primaryRole(roles)
  const canAdd = rolesOn.length > 0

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
        <Text style={styles.muted}>
          {rolesOn.length > 0
            ? `On: ${rolesOn
                .map((role) => (role.id === primary?.id ? `${role.name} ★` : role.name))
                .join(', ')}`
            : 'No roles are on'}
        </Text>
        {canAdd ? (
          <View style={switchStyles.row}>
            <Switch label="Working" selected={mode === 'working'} onPress={() => setMode('working')} />
            <Switch label="Done" selected={mode === 'done'} onPress={() => setMode('done')} />
          </View>
        ) : null}
      </View>
      <FlatList
        contentContainerStyle={styles.content}
        data={shown}
        keyExtractor={(item) => item.thread.id}
        ListHeaderComponent={statusError ? <Text style={styles.error}>{statusError}</Text> : null}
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

function Switch({
  label,
  selected,
  onPress,
}: {
  label: string
  selected: boolean
  onPress: () => void
}) {
  const { colors } = useChrome()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        borderWidth: 1,
        borderColor: selected ? colors.button : colors.lineStrong,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: selected ? colors.button : colors.card,
      }}
    >
      <Text style={{ color: selected ? colors.buttonText : colors.ink, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  )
}

const switchStyles = {
  row: { flexDirection: 'row' as const, gap: 8 },
}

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
