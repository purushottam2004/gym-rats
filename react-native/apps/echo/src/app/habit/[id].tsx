import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { ChevronLeft, Flame } from 'lucide-react-native'
import { useCallback, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useAuth } from '../../auth/AuthProvider'
import { LoadingBlock } from '../../components/BrandLoader'
import { HabitMonthCard } from '../../components/HabitMonthCard'
import { Screen } from '../../components/Screen'
import { loadHabitHistory } from '../../lib/gym'
import { habitManageFrequencyLabel } from '../../lib/habitReminders'
import { habitHistory, type HabitStreak } from '../../lib/habitSchedule'
import { localDate } from '../../lib/localDate'
import { useScreenStyles, useTheme } from '../../theme/ThemeProvider'

type Loaded = Awaited<ReturnType<typeof loadHabitHistory>>

function shortDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function streakRange(streak: HabitStreak): string | null {
  if (!streak.from || !streak.to) return null
  if (streak.from === streak.to) return shortDate(streak.from)
  return `${shortDate(streak.from)} – ${shortDate(streak.to)}`
}

/** Read-only progress for one Habit; settings stay under Edit habits. */
export default function HabitProgressScreen() {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const router = useRouter()
  const { session } = useAuth()
  const userId = session?.user.id
  const { id } = useLocalSearchParams<{ id: string }>()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [today, setToday] = useState(localDate)

  const load = useCallback(async () => {
    if (!userId || !id) return
    try {
      const next = await loadHabitHistory(userId, id)
      setToday(localDate())
      setLoaded(next)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load habit')
    }
  }, [userId, id])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  const history = useMemo(
    () => (loaded ? habitHistory({ ...loaded, today }) : null),
    [loaded, today],
  )
  const weekly = history?.unit === 'week'
  const units = (count: number) => `${history?.unit ?? 'day'}${count === 1 ? '' : 's'}`
  const range = history ? streakRange(history.best) : null

  return (
    <Screen
      header={
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Back"
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/habits'))}
            style={({ pressed }) => [screen.iconActionButton, pressed && screen.rowPressed]}
          >
            <ChevronLeft color={colors.accent} size={22} strokeWidth={2.25} />
          </Pressable>
          <View style={screen.rowMain}>
            <Text numberOfLines={1} style={screen.tabChromeTitle}>
              {loaded?.habit.name ?? 'Habit'}
            </Text>
            {loaded ? (
              <Text style={screen.muted}>{habitManageFrequencyLabel(loaded.habit)}</Text>
            ) : null}
          </View>
        </View>
      }
    >
      {error ? <Text style={screen.error}>{error}</Text> : null}
      {!history ? (
        error ? null : (
          <LoadingBlock label="Loading progress" />
        )
      ) : (
        <>
          <View style={[screen.card, styles.best]}>
            <Flame color={colors.accent} size={28} strokeWidth={2.25} />
            <Text style={[styles.bestNumber, { color: colors.text }]}>{history.best.length}</Text>
            <Text style={screen.body}>
              {weekly ? '' : 'scheduled '}
              {units(history.best.length)} in a row, your best
            </Text>
            {range ? <Text style={screen.muted}>{range}</Text> : null}
          </View>

          <View style={styles.stats}>
            <View style={[screen.card, styles.stat]}>
              <Text style={[styles.statNumber, { color: colors.habitCompleteText }]}>
                {history.current}
              </Text>
              <Text style={screen.muted}>Current streak, {units(history.current)}</Text>
            </View>
            <View style={[screen.card, styles.stat]}>
              <Text style={[styles.statNumber, { color: colors.habitCompleteText }]}>
                {history.doneDays}
              </Text>
              <Text style={screen.muted}>{history.doneDays === 1 ? 'Day' : 'Days'} done</Text>
            </View>
          </View>

          {history.months.map((month) => (
            <HabitMonthCard key={month.key} month={month} today={today} showWeekMarks={weekly} />
          ))}
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  best: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    gap: 4,
  },
  bestNumber: {
    fontSize: 56,
    fontWeight: '700',
    lineHeight: 62,
  },
  stats: {
    flexDirection: 'row',
    gap: 12,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    gap: 2,
  },
  statNumber: {
    fontSize: 26,
    fontWeight: '700',
  },
})
