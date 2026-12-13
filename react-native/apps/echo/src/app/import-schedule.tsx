import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { Pressable, Switch, Text, View } from 'react-native'
import { useAuth } from '../auth/AuthProvider'
import { BusyOverlay } from '../components/BrandLoader'
import { Screen } from '../components/Screen'
import { Toast, type ToastKind } from '../components/Toast'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'
import {
  loadGroupFriends,
  loadWeekdayLifts,
  mergeDayScheduleOverlay,
  mergeWeekdaySchedule,
  type Profile,
} from '../lib/gym'
import { localDate } from '../lib/localDate'
import { WEEKDAY_LABELS, weekdayFromDay, weekdayLongName, type Weekday } from '../lib/weekday'

type SourceKind = 'you' | 'friends'

export default function ImportScheduleScreen() {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const router = useRouter()
  const { session } = useAuth()
  const userId = session?.user.id
  const params = useLocalSearchParams<{ day?: string }>()
  const targetDay =
    typeof params.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.day)
      ? params.day
      : localDate()
  const targetWeekday = weekdayFromDay(targetDay)

  const [sourceKind, setSourceKind] = useState<SourceKind | null>(null)
  const [friends, setFriends] = useState<Profile[]>([])
  const [friendId, setFriendId] = useState<string | null>(null)
  const [sourceWeekday, setSourceWeekday] = useState<Weekday | null>(null)
  const [addToWeekly, setAddToWeekly] = useState(false)
  const [previewCount, setPreviewCount] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ kind: ToastKind; message: string } | null>(null)

  const sourceUserId = sourceKind === 'you' ? userId : friendId

  useFocusEffect(
    useCallback(() => {
      if (!userId) return
      void loadGroupFriends(userId)
        .then(setFriends)
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Could not load friends')
        })
    }, [userId]),
  )

  useFocusEffect(
    useCallback(() => {
      if (!sourceUserId || sourceWeekday == null) {
        setPreviewCount(null)
        return
      }
      let active = true
      void loadWeekdayLifts(sourceUserId, sourceWeekday)
        .then((rows) => {
          if (active) setPreviewCount(rows.length)
        })
        .catch(() => {
          if (active) setPreviewCount(null)
        })
      return () => {
        active = false
      }
    }, [sourceUserId, sourceWeekday]),
  )

  const friendName = useMemo(() => {
    if (!friendId) return null
    return friends.find((friend) => friend.id === friendId)?.display_name ?? 'Friend'
  }, [friendId, friends])

  const canImport = Boolean(userId && sourceUserId && sourceWeekday != null)

  async function runImport() {
    if (!userId || !sourceUserId || sourceWeekday == null) return
    setBusy(true)
    setError(null)
    try {
      const added = addToWeekly
        ? await mergeWeekdaySchedule({
            sourceUserId,
            sourceWeekday,
            targetUserId: userId,
            targetWeekday,
          })
        : await mergeDayScheduleOverlay({
            sourceUserId,
            sourceWeekday,
            targetUserId: userId,
            targetDay,
          })
      setToast({
        kind: 'success',
        message:
          added === 0
            ? 'Nothing new to add — those lifts are already on this day.'
            : addToWeekly
              ? `Added ${added} lift${added === 1 ? '' : 's'} to your ${weekdayLongName(targetWeekday)} schedule.`
              : `Added ${added} lift${added === 1 ? '' : 's'} for this day only.`,
      })
      setTimeout(() => router.back(), 700)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import schedule')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen
        header={
          <View style={screen.tabChrome}>
            <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={8}>
              <Text style={screen.muted}>Back</Text>
            </Pressable>
            <Text style={screen.tabChromeTitle}>Import schedule</Text>
            <View style={{ width: 40 }} />
          </View>
        }
      >
        {error ? <Text style={screen.error}>{error}</Text> : null}

        <Text style={screen.sectionTitle}>From</Text>
        <View style={screen.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: sourceKind === 'you' }}
            onPress={() => {
              setSourceKind('you')
              setFriendId(null)
            }}
            style={[screen.row, screen.rowFirst, sourceKind === 'you' && screen.rowPressed]}
          >
            <Text style={[screen.rowTitle, screen.rowMain]}>You</Text>
            {sourceKind === 'you' ? <Text style={screen.rowMeta}>Selected</Text> : null}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: sourceKind === 'friends' }}
            onPress={() => setSourceKind('friends')}
            style={[screen.row, sourceKind === 'friends' && screen.rowPressed]}
          >
            <Text style={[screen.rowTitle, screen.rowMain]}>Friends</Text>
            {sourceKind === 'friends' ? <Text style={screen.rowMeta}>Selected</Text> : null}
          </Pressable>
        </View>

        {sourceKind === 'friends' ? (
          <View style={screen.section}>
            <Text style={screen.sectionTitle}>Friend</Text>
            <View style={screen.card}>
              {friends.length === 0 ? (
                <View style={[screen.row, screen.rowFirst]}>
                  <Text style={screen.muted}>No friends in your groups yet.</Text>
                </View>
              ) : (
                friends.map((friend, index) => {
                  const selected = friend.id === friendId
                  return (
                    <Pressable
                      key={friend.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setFriendId(friend.id)}
                      style={[
                        screen.row,
                        index === 0 && screen.rowFirst,
                        selected && screen.rowPressed,
                      ]}
                    >
                      <Text style={[screen.rowTitle, screen.rowMain]}>
                        {friend.display_name ?? 'Unnamed'}
                      </Text>
                      {selected ? <Text style={screen.rowMeta}>Selected</Text> : null}
                    </Pressable>
                  )
                })
              )}
            </View>
          </View>
        ) : null}

        {sourceKind === 'you' || friendId ? (
          <View style={screen.section}>
            <Text style={screen.sectionTitle}>Whose weekday to copy</Text>
            <View style={screen.card}>
              {WEEKDAY_LABELS.map((day, index) => {
                const selected = sourceWeekday === day.value
                return (
                  <Pressable
                    key={day.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setSourceWeekday(day.value)}
                    style={[
                      screen.row,
                      index === 0 && screen.rowFirst,
                      selected && screen.rowPressed,
                    ]}
                  >
                    <Text style={[screen.rowTitle, screen.rowMain]}>{day.long}</Text>
                    {selected ? <Text style={screen.rowMeta}>Selected</Text> : null}
                  </Pressable>
                )
              })}
            </View>
            {previewCount != null ? (
              <Text style={[screen.muted, { marginTop: 8 }]}>
                {previewCount === 0
                  ? 'That day has no planned lifts.'
                  : `${previewCount} lift${previewCount === 1 ? '' : 's'} on that plan.`}
              </Text>
            ) : null}
          </View>
        ) : null}

        {canImport ? (
          <View style={screen.section}>
            <View style={screen.card}>
              <View style={[screen.row, screen.rowFirst]}>
                <View style={screen.rowMain}>
                  <Text style={screen.rowTitle}>Add to weekly schedule</Text>
                  <Text style={[screen.muted, { marginTop: 4 }]}>
                    Off: show those lifts on {targetDay === localDate() ? 'today' : targetDay} only
                    (empty until you log sets). On: merge into your recurring{' '}
                    {weekdayLongName(targetWeekday)} plan.
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Add to weekly schedule"
                  trackColor={{ false: colors.border, true: colors.accent }}
                  value={addToWeekly}
                  onValueChange={setAddToWeekly}
                />
              </View>
            </View>
            <Text style={[screen.muted, { marginTop: 8 }]}>
              Source:{' '}
              {sourceKind === 'you' ? 'You' : friendName} · {weekdayLongName(sourceWeekday!)}. Merge
              only — existing plan and logs stay.
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={busy || previewCount === 0}
              onPress={() => void runImport()}
              style={[
                screen.button,
                { marginTop: 16 },
                (busy || previewCount === 0) && screen.buttonDisabled,
              ]}
            >
              <Text style={screen.buttonText}>{busy ? 'Importing…' : 'Import'}</Text>
            </Pressable>
          </View>
        ) : null}
      </Screen>
      <BusyOverlay visible={busy} label="Importing" />
      <Toast
        visible={toast !== null}
        kind={toast?.kind ?? 'success'}
        message={toast?.message ?? ''}
        onHide={() => setToast(null)}
      />
    </View>
  )
}
