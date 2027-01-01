import { cardioOf, cardioText } from '../../lib/liftProgress'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { LoadingBlock } from '../../components/BrandLoader'
import { DayControls } from '../../components/DayControls'
import { InfoButton } from '../../components/InfoButton'
import { InfoListModal, type InfoListRow } from '../../components/InfoListModal'
import { NutrientProgressRow } from '../../components/NutrientProgressRow'
import { OrdinalNumber } from '../../components/OrdinalNumber'
import { Screen } from '../../components/Screen'
import { useAuth } from '../../auth/AuthProvider'
import { SafetyModal } from '../../components/SafetyModal'
import { useScreenStyles, useTheme } from '../../theme/ThemeProvider'
import { HabitSectionHeader } from '../../components/HabitSectionHeader'
import { HabitSwipeRow } from '../../components/HabitSwipeRow'
import { formatChapterDueLabel } from '../../lib/bookReminders'
import {
  chaptersForDay,
  chapterIsComplete,
  formatChapterOverdueFrom,
  type Book,
  type BookChapter,
} from '../../lib/bookSchedule'
import {
  loadBookChapters,
  loadBooks,
  loadFoods,
  loadHabitDayCounts,
  loadHabitSections,
  loadHabits,
  loadIntakes,
  loadLifts,
  loadNutrientGoals,
  loadPlannedLiftsForDay,
  loadProfile,
  loadSets,
  measureLabel,
  type Food,
  type Habit,
  type HabitDayCount,
  type HabitSection,
  type Intake,
  type Lift,
  type NutrientGoal,
  type Profile,
  type SetLog,
} from '../../lib/gym'
import { formatHabitCompletedAt } from '../../lib/habitReminders'
import { habitSectionCardsForDay } from '../../lib/habitSchedule'
import { liftCardsForDay } from '../../lib/liftCards'
import { groupIntakes } from '../../lib/intakeGroups'
import { localDate } from '../../lib/localDate'
import { foodDetail } from '../../lib/composition'
import {
  formatNutrientTotal,
  nutrientContributions,
  nutritionProgressLines,
  summarizeNutrition,
} from '../../lib/nutrition'

type InfoModalState = {
  title: string
  subtitle?: string
  rows: InfoListRow[]
  emptyMessage: string
  followTitle?: string
  followRows?: InfoListRow[]
}

export default function MemberScreen() {
  const screen = useScreenStyles()
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { session } = useAuth()
  const [safetyOpen, setSafetyOpen] = useState(false)
  const [day, setDay] = useState(localDate)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [intakes, setIntakes] = useState<Intake[]>([])
  const [sets, setSets] = useState<SetLog[]>([])
  const [plannedLifts, setPlannedLifts] = useState<Lift[]>([])
  const [habits, setHabits] = useState<Habit[]>([])
  const [habitSections, setHabitSections] = useState<HabitSection[]>([])
  const [habitCounts, setHabitCounts] = useState<HabitDayCount[]>([])
  const [books, setBooks] = useState<Book[]>([])
  const [bookChapters, setBookChapters] = useState<BookChapter[]>([])
  const [goals, setGoals] = useState<NutrientGoal[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [infoModal, setInfoModal] = useState<InfoModalState | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    // Load sections independently. One failing query (e.g. diet embed) must not
    // wipe lifts / habits / books that already succeeded.
    const settled = await Promise.allSettled([
      loadProfile(id),
        loadIntakes(id, day),
        loadSets(id, day),
        loadPlannedLiftsForDay(id, day),
        loadNutrientGoals(id),
      loadHabits(id),
      loadHabitSections(id),
      loadHabitDayCounts(id, day),
      loadBooks(id),
    ])
    const value = <T,>(index: number, fallback: T): T => {
      const result = settled[index]
      return result?.status === 'fulfilled' ? (result.value as T) : fallback
    }
    const firstError = settled.find((result) => result.status === 'rejected')
    const nextBooks = value<Book[]>(8, [])
    let nextChapters: BookChapter[] = []
    try {
      nextChapters = await loadBookChapters(nextBooks.map((book) => book.id))
    } catch {
      nextChapters = []
    }
    setProfile(value<Profile | null>(0, null))
    setIntakes(value<Intake[]>(1, []))
    setSets(value<SetLog[]>(2, []))
    setPlannedLifts(value<Lift[]>(3, []))
    setGoals(value<NutrientGoal[]>(4, []))
    setHabits(value<Habit[]>(5, []))
    setHabitSections(value<HabitSection[]>(6, []))
    setHabitCounts(value<HabitDayCount[]>(7, []))
    setBooks(nextBooks)
    setBookChapters(nextChapters)
    if (firstError && firstError.status === 'rejected') {
      const reason = firstError.reason
      setError(reason instanceof Error ? reason.message : 'Could not open this person')
    } else {
      setError(null)
    }
    setHydrated(true)
  }, [id, day])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  const today = localDate()
  const intakeGroups = useMemo(() => groupIntakes(intakes), [intakes])
  const { colors } = useTheme()
  const progress = useMemo(
    () => nutritionProgressLines(summarizeNutrition(intakes), goals, colors.habitCompleteBg),
    [intakes, goals, colors.habitCompleteBg],
  )
  const habitCards = useMemo(
    () => habitSectionCardsForDay(habits, habitSections, habitCounts, day),
    [habits, habitSections, habitCounts, day],
  )
  // Same as own Lifts tab: weekday plan cards even when no sets are logged yet.
  const liftCards = useMemo(() => liftCardsForDay(sets, plannedLifts), [sets, plannedLifts])
  const bookDayRows = useMemo(() => {
    const booksById = new Map(books.map((book) => [book.id, book]))
    return chaptersForDay({
      chapters: bookChapters,
      booksById,
      day,
      today: localDate(),
    })
  }, [books, bookChapters, day])

  function showNutrientInfo(nutrientId: string, nutrientName: string, unit: string) {
    const contributions = nutrientContributions(intakes, nutrientId)
    setInfoModal({
      title: nutrientName,
      subtitle: 'Contribution by food',
      rows: contributions.map((line) => ({
        key: line.key,
        label: `${line.foodName} · ${line.amount} ${measureLabel(line.measure)}`,
        value: `${formatNutrientTotal(line.total)} ${unit}`,
      })),
      emptyMessage: 'No foods contributed to this nutrient.',
    })
  }

  function showFoodTypeInfo(food: Food) {
    const detail = foodDetail(food)
    setInfoModal({
      title: food.name,
      subtitle: detail.subtitle,
      rows: detail.nutrientRows,
      followTitle: 'Made from',
      followRows: detail.partRows,
      emptyMessage: 'No nutrients defined for this food.',
    })
  }

  function showFoodInfo(intake: Intake) {
    showFoodTypeInfo(intake.food)
  }

  async function showFoodCatalog() {
    if (!id) return
    try {
      const foods = await loadFoods(id)
      setInfoModal({
        title: `${profile?.display_name ?? 'Member'}'s food catalog`,
        rows: foods.map((food) => ({
          key: food.id,
          label: food.name,
          value: measureLabel(food.measure),
          onInfo: () => showFoodTypeInfo(food),
        })),
        emptyMessage: 'No foods in this catalog yet.',
      })
    } catch (err) {
      setInfoModal({
        title: `${profile?.display_name ?? 'Member'}'s food catalog`,
        rows: [],
        emptyMessage: err instanceof Error ? err.message : 'Could not load this catalog',
      })
    }
  }

  async function showLiftCatalog() {
    try {
      const lifts = await loadLifts()
      setInfoModal({
        title: 'Lift catalog',
        subtitle: 'Shared by everyone',
        rows: lifts.map((lift) => ({
          key: lift.id,
          label: lift.name,
          value: '',
        })),
        emptyMessage: 'No lifts in the catalog yet.',
      })
    } catch (err) {
      setInfoModal({
        title: 'Lift catalog',
        rows: [],
        emptyMessage: err instanceof Error ? err.message : 'Could not load this catalog',
      })
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen
        header={
          <View style={screen.tabChrome}>
            <Text style={[screen.tabChromeTitle, { flexShrink: 1 }]} numberOfLines={1}>
              {profile?.display_name ?? 'Member'}
            </Text>
            <DayControls day={day} onChange={setDay} />
          </View>
        }
      >
        {error ? <Text style={screen.error}>{error}</Text> : null}
        {id && session && id !== session.user.id ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setSafetyOpen(true)}
            style={screen.secondaryButton}
          >
            <Text style={screen.secondaryButtonText}>Report or block</Text>
          </Pressable>
        ) : null}
        {!hydrated ? (
          <LoadingBlock label="Loading member" showMark />
        ) : (
          <>
            <View style={screen.card}>
              <View style={[screen.row, screen.rowFirst]}>
                <Text style={[screen.muted, screen.rowMain]}>Diet</Text>
                <InfoButton onPress={() => void showFoodCatalog()} />
              </View>
              {intakes.length > 0 ? (
                intakeGroups.map((group) => {
                  const row = group.first
                  return (
                    <View key={group.key} style={screen.row}>
                      <Text style={[screen.rowTitle, screen.rowMain]}>{row.food.name}</Text>
                      <View style={screen.choiceTrail}>
                        <Text style={screen.rowMeta}>
                          {group.amount} {measureLabel(row.food.measure)}
                        </Text>
                        <InfoButton onPress={() => showFoodInfo(row)} />
                      </View>
                    </View>
                  )
                })
              ) : (
                <View style={screen.row}>
                  <Text style={screen.muted}>No food logged for this day.</Text>
                </View>
              )}
            </View>
            {progress.length > 0 ? (
              <View style={screen.section}>
                <Text style={screen.sectionTitle}>
                  {day === today ? "Today's Nutrition Summary" : "Day's Nutrition Summary"}
                </Text>
                <View style={screen.card}>
                  {progress.map((line, index) => (
                    <NutrientProgressRow
                      key={line.id}
                      first={index === 0}
                      line={line}
                      onInfo={() => showNutrientInfo(line.id, line.name, line.unit)}
                    />
                  ))}
                </View>
              </View>
            ) : null}
            <View style={screen.section}>
              <View style={screen.modalHeader}>
                <Text style={screen.sectionTitle}>Lifts</Text>
                <InfoButton onPress={() => void showLiftCatalog()} />
              </View>
              {liftCards.length > 0 ? (
                liftCards.map(({ lift, rows: liftRows }) => (
                  <View key={lift.id} style={screen.card}>
                    <View style={[screen.row, screen.rowFirst]}>
                      <Text style={screen.muted}>{lift.name}</Text>
                    </View>
                    {liftRows.map((row) => (
                      <View key={row.id} style={screen.row}>
                        <View style={[screen.rowMain, screen.setLabelRow]}>
                          <OrdinalNumber value={row.attempt} />
                          <Text style={[screen.rowTitle, { flexShrink: 1 }]}>
                            {cardioOf(row) ? cardioText(cardioOf(row)!) : `${row.reps} reps`}
                          </Text>
                        </View>
                        {cardioOf(row) ? null : <Text style={screen.rowMeta}>{row.load_kg} kg</Text>}
                      </View>
                    ))}
                  </View>
                ))
              ) : (
                <View style={screen.card}>
                  <View style={[screen.row, screen.rowFirst]}>
                    <Text style={screen.muted}>No lifts planned or logged for this day.</Text>
                  </View>
                </View>
              )}
            </View>
            {habitCards.length > 0 ? (
              habitCards.map((card) => (
                <View key={card.key} style={screen.card}>
                  <HabitSectionHeader
                    title={card.title}
                    parts={card.rows.map((row) => ({ done: row.done, target: row.target }))}
                  />
                  {card.rows.map((row) => (
                    <HabitSwipeRow
                      key={row.habit.id}
                      name={row.habit.name}
                      done={row.done}
                      target={row.target}
                      complete={row.complete}
                      completedLabel={formatHabitCompletedAt(row.completed_at)}
                      readOnly
                      onIncrement={() => undefined}
                      onDecrement={() => undefined}
                    />
                  ))}
                </View>
              ))
            ) : (
              <View style={screen.card}>
                <View style={[screen.row, screen.rowFirst]}>
                  <Text style={[screen.muted, screen.rowMain]}>Habits</Text>
                </View>
                <View style={screen.row}>
                  <Text style={screen.muted}>
                    {habits.length === 0 ? 'No habits.' : 'Nothing due this day.'}
                  </Text>
                </View>
              </View>
            )}
            <View style={screen.card}>
              <View style={[screen.row, screen.rowFirst]}>
                <Text style={[screen.muted, screen.rowMain]}>Books</Text>
              </View>
              {bookDayRows.length > 0 ? (
                bookDayRows.map((row) => {
                  const complete = chapterIsComplete(row)
                  const dueLabel = formatChapterDueLabel(row.due_time)
                  const name = `${row.title} · ${row.book_title}${
                    !row.overdue && dueLabel ? ` · ${dueLabel}` : ''
                  }`
                  const overdueSubtitle =
                    row.overdue && row.scheduled_on
                      ? formatChapterOverdueFrom(row.scheduled_on)
                      : null
                  return (
                    <HabitSwipeRow
                      key={row.id}
                      name={name}
                      done={complete ? 1 : 0}
                      target={1}
                      complete={complete}
                      completedLabel={formatHabitCompletedAt(row.completed_at)}
                      subtitle={overdueSubtitle}
                      readOnly
                      onIncrement={() => undefined}
                      onDecrement={() => undefined}
                    />
                  )
                })
              ) : (
                <View style={screen.row}>
                  <Text style={screen.muted}>
                    {books.length === 0
                      ? 'No shared books.'
                      : 'No chapters scheduled for this day.'}
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </Screen>
      <SafetyModal
        key={safetyOpen ? 'open' : 'closed'}
        target={
          safetyOpen && id
            ? { kind: 'user', id, userId: id, userName: profile?.display_name ?? null }
            : null
        }
        onClose={() => setSafetyOpen(false)}
        onBlocked={() => router.back()}
      />
      <InfoListModal
        visible={infoModal !== null}
        title={infoModal?.title ?? ''}
        subtitle={infoModal?.subtitle}
        rows={infoModal?.rows ?? []}
        followTitle={infoModal?.followTitle}
        followRows={infoModal?.followRows}
        emptyMessage={infoModal?.emptyMessage ?? ''}
        onClose={() => setInfoModal(null)}
      />
    </View>
  )
}
