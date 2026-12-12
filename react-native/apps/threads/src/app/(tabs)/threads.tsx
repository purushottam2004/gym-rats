import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { ThreadRow } from '../../components/ThreadRow'
import { useThreads } from '../../data/ThreadsProvider'
import {
  activeRoles,
  threadsEmptyMessage,
  visibleThreads,
  type Thread,
} from '../../lib/model'
import { colors, PrimaryButton, styles } from '../../ui/chrome'

export default function ThreadsScreen() {
  const router = useRouter()
  const { ready, error, roles, threads, refresh } = useThreads()
  const [mode, setMode] = useState<'working' | 'done'>('working')
  const [refreshing, setRefreshing] = useState(false)

  useFocusEffect(
    useCallback(() => {
      setMode('working')
      void refresh()
    }, [refresh]),
  )

  const working = visibleThreads(threads, roles, 'working')
  const done = visibleThreads(threads, roles, 'done')
  const shown = mode === 'done' ? done : working
  const empty = threadsEmptyMessage({
    roles,
    mode,
    workingCount: working.length,
    doneCount: done.length,
  })
  const rolesOn = activeRoles(roles)
  const canAdd = rolesOn.length > 0

  async function pull() {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text style={styles.title}>Threads</Text>
          <ProfileAvatarButton />
        </View>
        <Text style={styles.muted}>
          {rolesOn.length > 0 ? `On: ${rolesOn.map((role) => role.name).join(', ')}` : 'No roles are on'}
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
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          ready ? <Text style={styles.muted}>{error ?? empty}</Text> : <Text style={styles.muted}>Loading</Text>
        }
        refreshControl={<RefreshControl onRefresh={() => void pull()} refreshing={refreshing} />}
        renderItem={({ item }: { item: Thread }) => (
          <ThreadRow
            onPress={() => router.push(`/thread/${item.id}`)}
            roles={roles}
            thread={item}
          />
        )}
      />
      <View style={styles.footer}>
        <PrimaryButton
          disabled={!canAdd}
          label="Add thread"
          onPress={() => router.push('/new-thread')}
        />
      </View>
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[switchStyles.item, selected && switchStyles.selected]}
    >
      <Text style={[switchStyles.text, selected && switchStyles.selectedText]}>{label}</Text>
    </Pressable>
  )
}

const switchStyles = {
  row: { flexDirection: 'row' as const, gap: 8 },
  item: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.card,
  },
  selected: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { color: colors.ink, fontWeight: '600' as const },
  selectedText: { color: '#fff' },
}
