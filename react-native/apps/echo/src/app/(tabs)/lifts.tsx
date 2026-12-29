import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio'
import { useFocusEffect, useRouter } from 'expo-router'
import { BookOpen, CalendarDays, Check, Download, Dumbbell, Mic, Plus } from 'lucide-react-native'
import { Image } from 'expo-image'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import { useAuth } from '../../auth/AuthProvider'
import { AddSetModal } from '../../components/AddSetModal'
import { cardioOf, cardioText, isCardio } from '../../lib/liftProgress'
import { Avatar } from '../../components/Avatar'
import { BusyOverlay, LoadingBlock } from '../../components/BrandLoader'
import { DayControls } from '../../components/DayControls'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { DeleteConfirmButton } from '../../components/DeleteConfirmButton'
import { InfoButton } from '../../components/InfoButton'
import { LiftGuideModal } from '../../components/LiftGuideModal'
import { OrdinalNumber } from '../../components/OrdinalNumber'
import { PhotoLightbox } from '../../components/PhotoLightbox'
import { Screen } from '../../components/Screen'
import { TabChrome } from '../../components/TabChrome'
import { Toast, type ToastKind } from '../../components/Toast'
import { useScreenStyles, useTheme } from '../../theme/ThemeProvider'
import {
  deleteSetAnytime,
  loadMuscles,
  loadPlannedLiftsForDay,
  loadSets,
  logSetFromVoice,
  onPendingSetsChanged,
  publicImageUrl,
  saveWeekForOffline,
  syncPendingSets,
  takeNewRecord,
  type Lift,
  type SetLog,
} from '../../lib/gym'
import { liftPlanGroupsByMuscle } from '../../lib/liftCatalog'
import { liftCardsForDay } from '../../lib/liftCards'
import { liftGuide } from '../../lib/liftGuide'
import {
  liftLoadStepFor,
  loadLiftLoadSteps,
  type LiftLoadStep,
  type LiftLoadSteps,
} from '../../lib/liftLoadStep'
import { localDate } from '../../lib/localDate'
import { isTransientNetworkError } from '../../lib/networkError'
import { savePictureForWeb } from '../../lib/offlineWeb'
import {
  pendingDeletes,
  pendingSets,
  savedCatalog,
  saveDay,
  savedDay,
  withPendingSets,
  type DaySnapshot,
} from '../../lib/offlineSets'
import { nextSetAttempt, type SetAttempt } from '../../lib/nextSetAttempt'
import { ordinalSuffix } from '../../lib/ordinal'
import {
  defaultSimilarDayLinks,
  loadSimilarDayLinks,
  type SimilarDayLinks,
} from '../../lib/similarDayJump'
import { weekdayFromDay } from '../../lib/weekday'

type AddTarget = {
  liftId: string
  liftName: string
  initialAttempt: SetAttempt
  todaySets: SetLog[]
  loadStep: LiftLoadStep
}

function recordingMimeType(): string {
  return Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4'
}

export default function LiftsScreen() {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const ACTION_ICON = colors.accent
  const { session } = useAuth()
  const router = useRouter()
  const userId = session?.user.id
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const recorderState = useAudioRecorderState(audioRecorder)
  const [day, setDay] = useState(localDate)
  const [rows, setRows] = useState<SetLog[]>([])
  const [planned, setPlanned] = useState<Lift[]>([])
  const [similarLinks, setSimilarLinks] = useState<SimilarDayLinks>(defaultSimilarDayLinks)
  const [hydrated, setHydrated] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [toast, setToast] = useState<{ kind: ToastKind; message: string } | null>(null)
  const [addTarget, setAddTarget] = useState<AddTarget | null>(null)
  const [lightboxLift, setLightboxLift] = useState<Lift | null>(null)
  const [guideLift, setGuideLift] = useState<Lift | null>(null)
  const [loadSteps, setLoadSteps] = useState<LiftLoadSteps>(() => loadLiftLoadSteps())

  const [offline, setOffline] = useState(false)
  const [muscles, setMuscles] = useState(() => savedCatalog(localStorage).muscles)
  const latestDay = useRef(day)
  useEffect(() => {
    latestDay.current = day
  }, [day])

  const show = useCallback(
    (snapshot: DaySnapshot) => {
      if (!userId) return
      setRows(
        withPendingSets(
          snapshot,
          pendingSets(localStorage),
          userId,
          day,
          pendingDeletes(localStorage),
          savedCatalog(localStorage).lifts,
        ),
      )
      setPlanned(snapshot.planned)
      setHydrated(true)
    },
    [userId, day],
  )

  const load = useCallback(async () => {
    if (!userId) return
    // Saved copy first, so there is something to use while the network answers.
    const saved = () => savedDay(localStorage, userId, day, weekdayFromDay(day))
    const before = saved()
    if (before) show(before)
    try {
      const [sets, planned] = await Promise.all([
        loadSets(userId, day),
        loadPlannedLiftsForDay(userId, day),
      ])
      saveDay(localStorage, userId, day, { sets, planned })
      if (latestDay.current !== day) return
      show({ sets, planned })
      setOffline(false)
      setError(null)
      void saveWeekForOffline(userId, localDate(), (imagePath) => {
        const url = publicImageUrl('lift-images', imagePath)
        if (!url) return
        if (Platform.OS === 'web') void savePictureForWeb(url)
        else void Image.prefetch(url, 'disk')
      })
    } catch (err) {
      if (latestDay.current !== day) return
      const message = err instanceof Error ? err.message : 'Could not load lifts'
      show(saved() ?? { sets: [], planned: [] })
      if (isTransientNetworkError(message)) {
        setOffline(true)
        setError(null)
      } else {
        setError(message)
      }
    }
  }, [userId, day, show])

  useEffect(() => onPendingSetsChanged(() => void load()), [load])

  useFocusEffect(
    useCallback(() => {
      setSimilarLinks(loadSimilarDayLinks())
      setLoadSteps(loadLiftLoadSteps())
      void syncPendingSets()
      void load()
      void loadMuscles().then(setMuscles).catch(() => {})
      // A record set on the add-set screen is announced on the way back.
      const record = takeNewRecord()
      if (record) setToast({ kind: 'success', message: record })
    }, [load]),
  )

  async function toggleVoice() {
    if (voiceBusy) return

    if (recorderState.isRecording) {
      setVoiceBusy(true)
      try {
        await audioRecorder.stop()
        const uri = audioRecorder.uri
        if (!uri) {
          setToast({ kind: 'error', message: 'No recording captured' })
          return
        }
        const result = await logSetFromVoice({
          day,
          audioUri: uri,
          mimeType: recordingMimeType(),
        })
        if (result.ok) {
          setToast({ kind: 'success', message: 'Set added' })
          await load()
        } else {
          setToast({ kind: 'error', message: result.error })
        }
      } catch (err) {
        const detail =
          err instanceof Error && err.message.trim()
            ? err.message.trim()
            : 'Could not add set from voice'
        setToast({ kind: 'error', message: detail })
      } finally {
        setVoiceBusy(false)
      }
      return
    }

    const permission = await AudioModule.requestRecordingPermissionsAsync()
    if (!permission.granted) {
      setToast({ kind: 'error', message: 'Microphone permission is required' })
      return
    }
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: true,
    })
    await audioRecorder.prepareToRecordAsync()
    audioRecorder.record()
  }

  const cards = liftCardsForDay(rows, planned)
  // Headed by body part; the treadmill is filed under Core but is its own thing here.
  const cardByLift = new Map(cards.map((card) => [card.lift.id, card]))
  const groups = liftPlanGroupsByMuscle(
    cards.map((card) => card.lift).filter((lift) => !isCardio(lift.name)),
    muscles,
  )
  const walking = cards.map((card) => card.lift).filter((lift) => isCardio(lift.name))
  if (walking.length > 0) groups.push({ key: 'cardio', title: 'Cardio', lifts: walking })
  const recording = recorderState.isRecording

  return (
    <View style={{ flex: 1 }}>
      <Screen
        header={
          <>
            <TabChrome
              icon={Dumbbell}
              title="Lifts"
              featuresTab="lifts"
              featuresTitle="Lifts features"
              trailing={
                <>
                  <DayControls day={day} onChange={setDay} similarLinks={similarLinks} />
                  <ProfileAvatarButton />
                </>
              }
            />
            <View style={screen.card}>
              <View style={screen.iconActionRow}>
                <Pressable
                  accessibilityLabel="Add a set"
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/add-set', params: { day } })}
                  style={({ pressed }) => [screen.iconActionButton, pressed && screen.rowPressed]}
                >
                  <Plus color={ACTION_ICON} size={22} strokeWidth={2.25} />
                </Pressable>
                <Pressable
                  accessibilityLabel="Week plan"
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/weekday-lifts',
                      params: { day, weekday: String(weekdayFromDay(day)) },
                    })
                  }
                  style={({ pressed }) => [screen.iconActionButton, pressed && screen.rowPressed]}
                >
                  <CalendarDays color={ACTION_ICON} size={20} strokeWidth={2.25} />
                </Pressable>
                <Pressable
                  accessibilityLabel="View catalogue"
                  accessibilityRole="button"
                  onPress={() => router.push('/lift-catalog')}
                  style={({ pressed }) => [screen.iconActionButton, pressed && screen.rowPressed]}
                >
                  <BookOpen color={ACTION_ICON} size={20} strokeWidth={2.25} />
                </Pressable>
                <Pressable
                  accessibilityLabel={recording ? 'Stop recording and add set' : 'Speak a set'}
                  accessibilityRole="button"
                  disabled={voiceBusy}
                  onPress={() => void toggleVoice()}
                  style={({ pressed }) => [
                    screen.iconActionButton,
                    recording && screen.micButtonActive,
                    (pressed || voiceBusy) && screen.buttonDisabled,
                  ]}
                >
                  <Mic color={recording ? colors.accentText : ACTION_ICON} size={20} strokeWidth={2.25} />
                </Pressable>
                <Pressable
                  accessibilityLabel="Import schedule"
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/import-schedule', params: { day } })}
                  style={({ pressed }) => [screen.iconActionButton, pressed && screen.rowPressed]}
                >
                  <Download color={ACTION_ICON} size={20} strokeWidth={2.25} />
                </Pressable>
              </View>
            </View>
          </>
        }
      >
        {error ? <Text style={screen.error}>{error}</Text> : null}
        {offline ? (
          <Text style={screen.muted}>
            No internet. Showing saved lifts. New sets sync when you reconnect.
          </Text>
        ) : null}
        {!hydrated ? (
          <LoadingBlock label="Loading lifts" />
        ) : (
          groups.map((group) => (
            <View key={group.key} style={{ gap: 8 }}>
              <Text accessibilityRole="header" style={screen.sectionTitle}>
                {group.title}
              </Text>
              {group.lifts.map((entry) => {
                const { lift, rows: liftRows } = cardByLift.get(entry.id)!
                return (
                <View key={lift.id} style={screen.card}>
                  <View style={[screen.row, screen.rowFirst]}>
                    <View style={[screen.setLabelRow, { flex: 1, minWidth: 0 }]}>
                      {/* 24px — a bit larger than the muted text, still within row padding / + icon. */}
                      <Pressable
                        accessibilityLabel={
                          lift.image_path
                            ? `View photo for ${lift.name}`
                            : `${lift.name} has no photo`
                        }
                        accessibilityRole="button"
                        disabled={!lift.image_path}
                        hitSlop={8}
                        onPress={() => {
                          if (lift.image_path) setLightboxLift(lift)
                        }}
                      >
                        <Avatar
                          bucket="lift-images"
                          name={lift.name}
                          path={lift.image_path}
                          size={24}
                        />
                      </Pressable>
                      <Text numberOfLines={1} style={[screen.muted, { flexShrink: 1 }]}>
                        {lift.name}
                      </Text>
                      <InfoButton onPress={() => setGuideLift(lift)} />
                    </View>
                    <Pressable
                      accessibilityLabel={`Add set for ${lift.name}`}
                      accessibilityRole="button"
                      hitSlop={8}
                      onPress={() =>
                        setAddTarget({
                          liftId: lift.id,
                          liftName: lift.name,
                          initialAttempt: nextSetAttempt(liftRows.map((row) => row.attempt)),
                          todaySets: liftRows,
                          loadStep: liftLoadStepFor(loadSteps, lift.id),
                        })
                      }
                    >
                      <Plus color={colors.accent} size={22} strokeWidth={2.25} />
                    </Pressable>
                  </View>
                  {liftRows.map((row) => (
                    <View key={row.id} style={screen.row}>
                      <View style={[screen.rowMain, screen.setLabelRow]}>
                        <OrdinalNumber value={row.attempt} />
                        <Text style={[screen.rowTitle, { flexShrink: 1 }]}>
                          {cardioOf(row) ? cardioText(cardioOf(row)!) : `${row.reps} reps`}
                        </Text>
                        {row.pending ? null : (
                          <Check accessibilityLabel="Saved" color={colors.textMuted} size={14} strokeWidth={2.5} />
                        )}
                      </View>
                      <View style={screen.choiceTrail}>
                        {cardioOf(row) ? null : <Text style={screen.rowMeta}>{row.load_kg} kg</Text>}
                        <DeleteConfirmButton
                          title="Delete set?"
                          message={`Remove ${row.attempt}${ordinalSuffix(row.attempt)} set (${cardioOf(row) ? cardioText(cardioOf(row)!) : `${row.reps} reps · ${row.load_kg} kg`})?`}
                          onConfirm={() => deleteSetAnytime({ id: row.id, day: row.logged_on })}
                        />
                      </View>
                    </View>
                  ))}
                </View>
                )
              })}
            </View>
          ))
        )}
      </Screen>
      {addTarget ? (
        <AddSetModal
          key={`${addTarget.liftId}-${addTarget.initialAttempt}-${day}`}
          visible
          liftId={addTarget.liftId}
          liftName={addTarget.liftName}
          day={day}
          initialAttempt={addTarget.initialAttempt}
          todaySets={addTarget.todaySets}
          loadStep={addTarget.loadStep}
          onCancel={() => setAddTarget(null)}
          onSaved={() => {
            setAddTarget(null)
            setToast({ kind: 'success', message: takeNewRecord() ?? 'Set added' })
            void load()
          }}
        />
      ) : null}
      {guideLift ? (
        <LiftGuideModal
          liftId={guideLift.id}
          liftName={guideLift.name}
          guide={liftGuide(guideLift.id)}
          onClose={() => setGuideLift(null)}
        />
      ) : null}
      <PhotoLightbox
        visible={lightboxLift !== null}
        bucket="lift-images"
        name={lightboxLift?.name}
        path={lightboxLift?.image_path}
        onClose={() => setLightboxLift(null)}
      />
      <Toast
        visible={toast !== null}
        kind={toast?.kind ?? 'success'}
        message={toast?.message ?? ''}
        durationMs={toast?.kind === 'error' ? 5600 : 2800}
        onHide={() => setToast(null)}
      />
      <BusyOverlay visible={voiceBusy} label="Adding set…" />
    </View>
  )
}
