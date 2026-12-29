import { useEffect, useMemo, useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, View } from 'react-native'
import { useAuth } from '../auth/AuthProvider'
import { loadNearestPriorDayLiftSets, logSet, type SetLog } from '../lib/gym'
import { savedPriorSets } from '../lib/offlineSets'
import { LiftLastTime } from './LiftLastTime'
import {
  formatLoadKg,
  type LiftLoadStep,
  stepLoadKg,
} from '../lib/liftLoadStep'
import { type SetAttempt } from '../lib/nextSetAttempt'
import { setLogDefaults, type SetLogDefaults } from '../lib/setLogDefaults'
import { useScreenStyles } from '../theme/ThemeProvider'
import { CardioFields } from './CardioFields'
import { cardioDefaults, isCardio, type Cardio } from '../lib/liftProgress'
import { NumberStepper } from './NumberStepper'

const SET_NUMBERS = [1, 2, 3, 4, 5] as const

type Props = {
  visible: boolean
  liftId: string
  liftName: string
  day: string
  /** Prefill for set number (e.g. next unused attempt). Remount to refresh. */
  initialAttempt?: SetAttempt
  /** Sets already logged for this lift today (drives defaults). */
  todaySets: readonly SetLog[]
  /** Kg stepper delta from the lift card (2.5 or 5). */
  loadStep: LiftLoadStep
  onSaved: () => void
  onCancel: () => void
}

export function AddSetModal({
  visible,
  liftId,
  liftName,
  day,
  initialAttempt = 1,
  todaySets,
  loadStep,
  onSaved,
  onCancel,
}: Props) {
  const screen = useScreenStyles()
  const { session } = useAuth()
  const userId = session?.user.id
  const [setNumber, setSetNumber] = useState<SetAttempt>(initialAttempt)
  const [override, setOverride] = useState<SetLogDefaults | null>(null)
  const [overrideAttempt, setOverrideAttempt] = useState<SetAttempt | null>(null)
  const [priorDaySets, setPriorDaySets] = useState<SetLog[]>([])
  const [priorLoadedFor, setPriorLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const needsPriorDay = todaySets.length === 0
  const priorKey = `${userId ?? ''}:${liftId}:${day}`
  // What was saved last time keeps the form usable without internet.
  const savedPrior = useMemo(
    () => (userId ? savedPriorSets(localStorage, userId, liftId, day) : []),
    [userId, liftId, day],
  )
  const priorLoaded = priorLoadedFor === priorKey
  const priorReady = !needsPriorDay || priorLoaded || savedPrior.length > 0
  const defaultsPending = !priorReady

  useEffect(() => {
    if (!visible || !needsPriorDay || !userId) return
    let cancelled = false
    // Do not hold the form for a slow or missing connection.
    const giveUp = setTimeout(() => {
      if (cancelled) return
      setPriorDaySets(savedPriorSets(localStorage, userId, liftId, day))
      setPriorLoadedFor(priorKey)
    }, 2500)
    void loadNearestPriorDayLiftSets(userId, liftId, day)
      .then((rows) => {
        if (cancelled) return
        setPriorDaySets(rows)
        setPriorLoadedFor(priorKey)
      })
      .catch(() => {
        if (cancelled) return
        setPriorDaySets(savedPriorSets(localStorage, userId, liftId, day))
        setPriorLoadedFor(priorKey)
      })
    return () => {
      cancelled = true
      clearTimeout(giveUp)
    }
  }, [visible, needsPriorDay, userId, liftId, day, priorKey])

  const defaults = useMemo(() => {
    if (!priorReady) return { reps: 0, loadKg: 0 }
    const prior = priorLoaded ? priorDaySets : savedPrior
    return setLogDefaults(setNumber, todaySets, needsPriorDay ? prior : null)
  }, [priorReady, priorLoaded, savedPrior, setNumber, todaySets, needsPriorDay, priorDaySets])

  const activeOverride = overrideAttempt === setNumber ? override : null
  const reps = activeOverride?.reps ?? defaults.reps
  const loadKg = activeOverride?.loadKg ?? defaults.loadKg
  const controlsBusy = busy || defaultsPending

  const cardio = isCardio(liftName)
  const [walkDraft, setWalkDraft] = useState<Cardio | null>(null)
  const walk = walkDraft ?? cardioDefaults(setNumber, todaySets, priorLoaded ? priorDaySets : savedPrior)

  function selectSetNumber(next: SetAttempt) {
    setOverride(null)
    setWalkDraft(null)
    setOverrideAttempt(null)
    setSetNumber(next)
  }

  function writeDraft(next: SetLogDefaults) {
    setOverrideAttempt(setNumber)
    setOverride(next)
  }

  async function save() {
    if (!liftId || !day) {
      setError('Pick a lift and day first')
      return
    }
    if (!cardio && (!Number.isInteger(reps) || reps < 1)) {
      setError('Reps are a whole number, 1 or more')
      return
    }
    if (!cardio && !(loadKg >= 0)) {
      setError('Kilograms cannot be negative')
      return
    }
    setBusy(true)
    try {
      await logSet({
        liftId,
        day,
        attempt: setNumber,
        ...(cardio ? { reps: 1, loadKg: 0, cardio: walk } : { reps, loadKg }),
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={screen.modalBackdrop}
      >
        <View style={screen.confirmCard}>
          <Text style={screen.sectionTitle}>Add a set</Text>
          <Text style={screen.body}>{liftName}</Text>
          <LiftLastTime liftId={liftId} liftName={liftName} day={day} />
          <Text style={screen.label}>Set Number</Text>
          <View style={screen.setNumberRow}>
            {SET_NUMBERS.map((n) => {
              const selected = setNumber === n
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  disabled={controlsBusy}
                  key={n}
                  onPress={() => selectSetNumber(n)}
                  style={({ pressed }) => [
                    screen.setNumberCircle,
                    selected && screen.setNumberCircleSelected,
                    pressed && !selected && screen.setNumberCirclePressed,
                  ]}
                >
                  <Text style={[screen.setNumberCircleText, selected && screen.setNumberCircleTextSelected]}>
                    {n}
                  </Text>
                </Pressable>
              )
            })}
          </View>
          {cardio ? (
            <CardioFields value={walk} disabled={controlsBusy} onChange={setWalkDraft} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={screen.label}>Reps</Text>
                <NumberStepper
                  accessibilityLabel="Reps"
                  decrementDisabled={reps <= 0}
                  disabled={controlsBusy}
                  onDecrement={() => writeDraft({ reps: Math.max(0, reps - 1), loadKg })}
                  onIncrement={() => writeDraft({ reps: reps + 1, loadKg })}
                  valueLabel={String(reps)}
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={screen.label}>Kilograms</Text>
                <NumberStepper
                  accessibilityLabel="Kilograms"
                  decrementDisabled={loadKg <= 0}
                  disabled={controlsBusy}
                  onDecrement={() => writeDraft({ reps, loadKg: stepLoadKg(loadKg, -loadStep) })}
                  onIncrement={() => writeDraft({ reps, loadKg: stepLoadKg(loadKg, loadStep) })}
                  valueLabel={formatLoadKg(loadKg)}
                />
              </View>
            </View>
          )}
          {error ? <Text style={screen.error}>{error}</Text> : null}
          <View style={screen.confirmActions}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onCancel}
              style={({ pressed }) => [screen.confirmCancel, pressed && screen.rowPressed]}
            >
              <Text style={screen.secondaryButtonText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={controlsBusy}
              onPress={() => void save()}
              style={({ pressed }) => [
                screen.confirmPrimary,
                controlsBusy && screen.buttonDisabled,
                pressed && screen.rowPressed,
              ]}
            >
              <Text style={screen.confirmPrimaryText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
