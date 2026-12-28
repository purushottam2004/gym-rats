import { useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import type { Intake } from '../lib/gym'
import { intakeDeleteMessage, type IntakeGroup } from '../lib/intakeGroups'
import { measureLabel } from '../lib/measure'
import { useScreenStyles } from '../theme/ThemeProvider'
import { DeleteConfirmButton } from './DeleteConfirmButton'
import { TrashButton } from './TrashButton'

type Props = {
  group: IntakeGroup<Intake>
  onDelete: (ids: string[]) => Promise<void>
  onSingleError: (message: string) => void
}

export function IntakeDeleteButton({ group, onDelete, onSingleError }: Props) {
  const screen = useScreenStyles()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<Intake[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busyRef = useRef(false)

  if (group.intakes.length === 1 && !open) {
    const intake = group.first
    return (
      <DeleteConfirmButton
        title="Delete food?"
        message={intakeDeleteMessage([intake])}
            onConfirm={() =>
              void onDelete([intake.id]).catch((err: unknown) =>
                onSingleError(err instanceof Error ? err.message : 'Could not delete food'),
              )
            }
      />
    )
  }

  function close() {
    if (busyRef.current) return
    setOpen(false)
    setSelected(null)
    setError(null)
  }

  async function confirm() {
    if (!selected || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      await onDelete(selected.map((intake) => intake.id))
      setOpen(false)
      setSelected(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete food')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const measure = measureLabel(group.first.food.measure)

  return (
    <>
      <TrashButton
        onPress={() => {
          setSelected(null)
          setError(null)
          setOpen(true)
        }}
      />
      <Modal animationType="fade" transparent visible={open} onRequestClose={close}>
        <View style={screen.modalBackdrop}>
          <View style={screen.confirmCard}>
            <Text style={screen.sectionTitle}>Delete food?</Text>
            {selected ? (
              <>
                <Text style={screen.body}>{intakeDeleteMessage(selected)}</Text>
                {error ? <Text style={screen.error}>{error}</Text> : null}
                <View style={screen.confirmActions}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => {
                      setSelected(null)
                      setError(null)
                    }}
                    style={({ pressed }) => [screen.confirmCancel, pressed && screen.rowPressed]}
                  >
                    <Text style={screen.secondaryButtonText}>Back</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => void confirm()}
                    style={({ pressed }) => [
                      screen.confirmDelete,
                      pressed && screen.rowPressed,
                      busy && screen.buttonDisabled,
                    ]}
                  >
                    <Text style={screen.leaveText}>{busy ? 'Deleting…' : 'Delete'}</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={screen.body}>
                  Choose which {group.first.food.name} to remove from this day&apos;s log.
                </Text>
                <ScrollView style={[screen.modalScroll, { maxHeight: 320 }]}>
                  <View style={screen.card}>
                    {group.intakes.map((intake, index) => (
                      <View key={intake.id} style={[screen.row, index === 0 && screen.rowFirst]}>
                        <View style={screen.rowMain}>
                          <Text style={screen.rowTitle}>
                            {intake.amount} {measure}
                          </Text>
                          {intake.source_habit_name ? (
                            <Text style={screen.muted}>{intake.source_habit_name}</Text>
                          ) : null}
                        </View>
                        <TrashButton onPress={() => setSelected([intake])} />
                      </View>
                    ))}
                  </View>
                </ScrollView>
                <View style={screen.confirmActions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={close}
                    style={({ pressed }) => [screen.confirmCancel, pressed && screen.rowPressed]}
                  >
                    <Text style={screen.secondaryButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setSelected([...group.intakes])}
                    style={({ pressed }) => [screen.confirmDelete, pressed && screen.rowPressed]}
                  >
                    <Text style={screen.leaveText}>Delete all</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  )
}
