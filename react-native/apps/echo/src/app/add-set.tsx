import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { Circle, CircleCheck } from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useAuth } from '../auth/AuthProvider'
import { DayControls } from '../components/DayControls'
import { NumberStepper } from '../components/NumberStepper'
import { Screen } from '../components/Screen'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'
import {
  loadLifts,
  loadMuscles,
  loadNearestPriorDayLiftSets,
  loadSets,
  logSet,
  type Lift,
  type Muscle,
  type SetLog,
} from '../lib/gym'
import { liftCatalogGroupsWithLifts } from '../lib/liftCatalog'
import {
  formatLoadKg,
  liftLoadStepFor,
  loadLiftLoadSteps,
  stepLoadKg,
} from '../lib/liftLoadStep'
import { localDate } from '../lib/localDate'
import { setLogDefaults, type SetLogDefaults } from '../lib/setLogDefaults'

const SET_NUMBERS = [1, 2, 3, 4, 5] as const

export default function AddSetScreen() {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const { session } = useAuth()
  const userId = session?.user.id
  const { day: dayParam } = useLocalSearchParams<{ day: string }>()
  const router = useRouter()
  const [day, setDay] = useState(() => dayParam || localDate())
  const [lifts, setLifts] = useState<Lift[]>([])
  const [muscles, setMuscles] = useState<Muscle[]>([])
  const [liftId, setLiftId] = useState<string | null>(null)
  const [setNumber, setSetNumber] = useState<(typeof SET_NUMBERS)[number]>(1)
  const [override, setOverride] = useState<SetLogDefaults | null>(null)
  const [overrideAttempt, setOverrideAttempt] = useState<number | null>(null)
  const [todaySets, setTodaySets] = useState<SetLog[]>([])
  const [todayLoadedFor, setTodayLoadedFor] = useState<string | null>(null)
  const [priorDaySets, setPriorDaySets] = useState<SetLog[]>([])
  const [priorLoadedFor, setPriorLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useFocusEffect(
    useCallback(() => {
      if (dayParam) setDay(dayParam)
      void Promise.all([loadLifts(), loadMuscles()])
        .then(([nextLifts, nextMuscles]) => {
          setLifts(nextLifts)
          setMuscles(nextMuscles)
          setLiftId((current) => current ?? nextLifts[0]?.id ?? null)
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not load lifts'))
    }, [dayParam]),
  )

  const sessionKey = `${userId ?? ''}:${liftId ?? ''}:${day}`
  const todayReady = Boolean(userId && liftId && todayLoadedFor === sessionKey)
  const needsPriorDay = todayReady && todaySets.length === 0
  const priorReady = !needsPriorDay || priorLoadedFor === sessionKey
  const defaultsPending = Boolean(liftId && userId) && (!todayReady || !priorReady)

  const loadStep = useMemo(
    () => (liftId ? liftLoadStepFor(loadLiftLoadSteps(), liftId) : 2.5),
    [liftId],
  )

  useEffect(() => {
    if (!userId || !liftId || !day) return
    let cancelled = false
    void loadSets(userId, day)
      .then((rows) => {
        if (cancelled) return
        setTodaySets(rows.filter((row) => row.lift.id === liftId))
        setTodayLoadedFor(sessionKey)
      })
      .catch(() => {
        if (cancelled) return
        setTodaySets([])
        setTodayLoadedFor(sessionKey)
      })
    return () => {
      cancelled = true
    }
  }, [userId, liftId, day, sessionKey])

  useEffect(() => {
    if (!userId || !liftId || !day || !needsPriorDay) return
    let cancelled = false
    void loadNearestPriorDayLiftSets(userId, liftId, day)
      .then((rows) => {
        if (cancelled) return
        setPriorDaySets(rows)
        setPriorLoadedFor(sessionKey)
      })
      .catch(() => {
        if (cancelled) return
        setPriorDaySets([])
        setPriorLoadedFor(sessionKey)
      })
    return () => {
      cancelled = true
    }
  }, [userId, liftId, day, needsPriorDay, sessionKey])

  const defaults = useMemo(() => {
    if (!todayReady || !priorReady) return { reps: 0, loadKg: 0 }
    return setLogDefaults(setNumber, todaySets, needsPriorDay ? priorDaySets : null)
  }, [todayReady, priorReady, setNumber, todaySets, needsPriorDay, priorDaySets])

  const activeOverride = overrideAttempt === setNumber ? override : null
  const reps = activeOverride?.reps ?? defaults.reps
  const loadKg = activeOverride?.loadKg ?? defaults.loadKg

  const groups = useMemo(() => liftCatalogGroupsWithLifts(lifts, muscles), [lifts, muscles])

  function selectLift(nextLiftId: string) {
    setOverride(null)
    setOverrideAttempt(null)
    setLiftId(nextLiftId)
  }

  function selectSetNumber(next: (typeof SET_NUMBERS)[number]) {
    setOverride(null)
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
    if (!Number.isInteger(reps) || reps < 1) {
      setError('Reps are a whole number, 1 or more')
      return
    }
    if (!(loadKg >= 0)) {
      setError('Kilograms cannot be negative')
      return
    }
    try {
      await logSet({ liftId, day, attempt: setNumber, reps, loadKg })
      router.back()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    }
  }

  return (
    <Screen
      header={
        <View style={screen.tabChrome}>
          <Text style={[screen.tabChromeTitle, { flexShrink: 1 }]} numberOfLines={1}>
            Add a set
          </Text>
          <DayControls
            day={day}
            onChange={(next) => {
              setOverride(null)
              setOverrideAttempt(null)
              setDay(next)
            }}
          />
        </View>
      }
      footer={
        <View style={{ gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/new-lift')}
            style={({ pressed }) => [screen.addCard, pressed && screen.rowPressed]}
          >
            <Text style={screen.addText}>New lift</Text>
          </Pressable>
          <Text style={screen.label}>Set Number</Text>
          <View style={screen.setNumberRow}>
            {SET_NUMBERS.map((n) => {
              const selected = setNumber === n
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  disabled={defaultsPending}
                  key={n}
                  onPress={() => selectSetNumber(n)}
                  style={({ pressed }) => [
                    screen.setNumberCircle,
                    selected && screen.setNumberCircleSelected,
                    pressed && !selected && screen.setNumberCirclePressed,
                  ]}
                >
                  <Text
                    style={[
                      screen.setNumberCircleText,
                      selected && screen.setNumberCircleTextSelected,
                    ]}
                  >
                    {n}
                  </Text>
                </Pressable>
              )
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={screen.label}>Reps</Text>
              <NumberStepper
                accessibilityLabel="Reps"
                decrementDisabled={reps <= 0}
                disabled={defaultsPending}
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
                disabled={defaultsPending}
                onDecrement={() => writeDraft({ reps, loadKg: stepLoadKg(loadKg, -loadStep) })}
                onIncrement={() => writeDraft({ reps, loadKg: stepLoadKg(loadKg, loadStep) })}
                valueLabel={formatLoadKg(loadKg)}
              />
            </View>
          </View>
          {error ? <Text style={screen.error}>{error}</Text> : null}
          <Pressable
            disabled={defaultsPending}
            onPress={() => void save()}
            style={[screen.save, defaultsPending && screen.buttonDisabled]}
          >
            <Text style={screen.buttonText}>Save</Text>
          </Pressable>
        </View>
      }
    >
      {groups.map((group) => (
        <View key={group.key} style={screen.card}>
          <View style={[screen.row, screen.rowFirst]}>
            <Text style={screen.muted}>{group.title}</Text>
          </View>
          {group.lifts.map((lift) => {
            const selectedLift = liftId === lift.id
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: selectedLift }}
                key={lift.id}
                onPress={() => selectLift(lift.id)}
                style={({ pressed }) => [
                  screen.row,
                  selectedLift && screen.rowSelected,
                  pressed && (selectedLift ? screen.rowSelectedPressed : screen.rowPressed),
                ]}
              >
                <Text style={[screen.rowTitle, selectedLift && screen.rowTitleSelected]}>
                  {lift.name}
                </Text>
                {selectedLift ? (
                  <CircleCheck color={colors.accent} size={20} strokeWidth={2.25} />
                ) : (
                  <Circle color={colors.border} size={20} strokeWidth={1.75} />
                )}
              </Pressable>
            )
          })}
        </View>
      ))}
    </Screen>
  )
}
