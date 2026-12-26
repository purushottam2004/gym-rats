import { StyleSheet, Text, View } from 'react-native'
import type { HabitHistoryDay, HabitHistoryMonth } from '../lib/habitSchedule'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'

const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

type Props = {
  month: HabitHistoryMonth
  today: string
  /** Weekly Habits get a dot beside each week that reached the target. */
  showWeekMarks: boolean
}

/** One calendar month, Monday first, with done days filled green. */
export function HabitMonthCard({ month, today, showWeekMarks }: Props) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const [year, monthNumber] = month.key.split('-').map(Number)
  const title = new Date(year, monthNumber - 1, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })

  return (
    <View style={[screen.card, styles.card]}>
      <View style={styles.header}>
        <Text style={[screen.rowTitle, styles.title]}>{title}</Text>
        <Text style={screen.muted}>{month.doneDays} done</Text>
      </View>
      <View style={styles.grid}>
        <View style={styles.week}>
          {WEEKDAY_INITIALS.map((initial, index) => (
            <View key={index} style={styles.slot}>
              <Text style={[styles.weekday, { color: colors.textMuted }]}>{initial}</Text>
            </View>
          ))}
          {showWeekMarks ? <View style={styles.mark} /> : null}
        </View>
        {month.weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.week}>
            {week.days.map((day, index) => (
              <View key={day?.date ?? index} style={styles.slot}>
                {day ? <DayCell day={day} isToday={day.date === today} /> : null}
              </View>
            ))}
            {showWeekMarks ? (
              <View style={styles.mark}>
                {week.met ? (
                  <View
                    accessibilityLabel="Weekly target met"
                    style={[styles.dot, { backgroundColor: colors.habitCompleteBorder }]}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  )
}

function DayCell({ day, isToday }: { day: HabitHistoryDay; isToday: boolean }) {
  const { colors } = useTheme()
  const look = {
    done: { background: colors.habitCompleteBorder, text: '#052e16' },
    partial: { background: colors.habitCompleteBg, text: colors.text },
    missed: { background: colors.surfaceAlt, text: colors.textMuted },
    pending: { background: colors.surfaceAlt, text: colors.text },
    rest: { background: 'transparent', text: colors.textMuted },
    outside: { background: 'transparent', text: colors.placeholder },
  }[day.status]

  return (
    <View
      accessibilityLabel={`${day.date} ${day.status}`}
      style={[
        styles.cell,
        { backgroundColor: look.background },
        day.status === 'outside' && styles.faded,
        isToday && { borderColor: colors.accent },
      ]}
    >
      <Text
        style={[styles.number, { color: look.text }, day.status === 'done' && styles.numberDone]}
      >
        {Number(day.date.slice(8))}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontWeight: '600',
  },
  grid: {
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
    gap: 4,
  },
  week: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  slot: {
    flex: 1,
    alignItems: 'center',
  },
  weekday: {
    fontSize: 11,
    fontWeight: '600',
  },
  cell: {
    width: '100%',
    maxWidth: 40,
    height: 34,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faded: {
    opacity: 0.5,
  },
  number: {
    fontSize: 12,
  },
  numberDone: {
    fontWeight: '700',
  },
  mark: {
    width: 10,
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
})
