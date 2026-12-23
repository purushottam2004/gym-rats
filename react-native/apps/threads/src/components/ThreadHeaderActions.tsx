import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { useThreads } from '../data/ThreadsProvider'
import { confirmDelete, notify } from '../lib/confirm'
import { deleteThread } from '../lib/db'
import { hasChildren } from '../lib/model'
import { useChrome } from '../ui/chrome'
import { HeaderIconButton, PencilIcon, TrashIcon } from './Icons'

/** Rename and delete, at the top right of a thread. */
export function ThreadHeaderActions({ id }: { id: string }) {
  const { colors } = useChrome()
  const router = useRouter()
  const { threads, refresh } = useThreads()
  const thread = threads.find((item) => item.id === id)

  async function remove() {
    if (!thread) return
    if (hasChildren(threads, id)) {
      notify('Cannot delete', 'This thread has child threads. Delete them first.')
      return
    }
    const ok = await confirmDelete('Delete thread', `Delete ${thread.name}?`)
    if (!ok) return
    const message = await deleteThread(id)
    if (message) {
      notify('Cannot delete', message)
      return
    }
    await refresh()
    router.back()
  }

  return (
    <View style={styles.row}>
      <HeaderIconButton
        label="Rename thread"
        onPress={() => router.push({ pathname: '/rename-thread', params: { id } })}
      >
        <PencilIcon color={colors.ink} />
      </HeaderIconButton>
      <HeaderIconButton label="Delete thread" onPress={() => void remove()}>
        <TrashIcon color={colors.danger} />
      </HeaderIconButton>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
})
