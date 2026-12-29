import { Image } from 'expo-image'
import { Play, X } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { Linking, Modal, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { formVideo } from '../lib/formVideos'
import { isAssisted, isCardio } from '../lib/liftProgress'
import { useLiftHistory } from '../lib/useLiftHistory'
import { LiftProgress } from './LiftProgress'
import { liftViewKey, muscleList, type LiftGuide, type MuscleKey } from '../lib/liftGuide'
import {
  LIFT_VIEWS,
  VIEW_COLUMNS,
  VIEW_FRAME_HEIGHT,
  VIEW_FRAME_WIDTH,
  VIEW_ROWS,
} from '../lib/liftViews'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'

const FRAMES = VIEW_COLUMNS * VIEW_ROWS
const WIDTH = 130
const HEIGHT = Math.round((WIDTH * VIEW_FRAME_HEIGHT) / VIEW_FRAME_WIDTH)
/** Finger travel, in points, for one step of the turn. */
const DRAG_STEP = 9
/** Matches the colours baked into the rendered views. */
const MAIN_COLOR = '#d7261e'
const HELPER_COLOR = '#f5a524'
const VIEW_BACKGROUND = '#f5f5f4'
function RotatingBody({ source, label }: { source: number; label: string }) {
  const screen = useScreenStyles()
  const [frame, setFrame] = useState(0)
  const frameRef = useRef(0)
  const startRef = useRef({ x: 0, y: 0, frame: 0 })

  const turnTo = (next: number) => {
    const wrapped = ((next % FRAMES) + FRAMES) % FRAMES
    frameRef.current = wrapped
    setFrame(wrapped)
  }

  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View
        onStartShouldSetResponder={() => false}
        onStartShouldSetResponderCapture={(event) => {
          const { pageX, pageY } = event.nativeEvent
          startRef.current = { x: pageX, y: pageY, frame: frameRef.current }
          return false
        }}
        // Only sideways drags turn the body; vertical ones still scroll the sheet.
        onMoveShouldSetResponder={(event) => {
          const { pageX, pageY } = event.nativeEvent
          return Math.abs(pageX - startRef.current.x) > Math.abs(pageY - startRef.current.y)
        }}
        onResponderTerminationRequest={() => false}
        onResponderMove={(event) => {
          const { x, frame: from } = startRef.current
          turnTo(from + Math.round((event.nativeEvent.pageX - x) / DRAG_STEP))
        }}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        style={{
          width: WIDTH,
          height: HEIGHT,
          overflow: 'hidden',
          borderRadius: 12,
          backgroundColor: VIEW_BACKGROUND,
          // On phone browsers, leave only up/down swipes to the page.
          ...(Platform.OS === 'web' ? ({ touchAction: 'pan-y', userSelect: 'none' } as object) : null),
        }}
      >
        <Image
          source={source}
          allowDownscaling={false}
          style={{
            position: 'absolute',
            width: WIDTH * VIEW_COLUMNS,
            height: HEIGHT * VIEW_ROWS,
            left: -(frame % VIEW_COLUMNS) * WIDTH,
            top: -Math.floor(frame / VIEW_COLUMNS) * HEIGHT,
          }}
        />
      </View>
      <Text style={screen.muted}>Swipe left or right to turn</Text>
    </View>
  )
}

function MuscleLine({ color, title, keys }: { color: string; title: string; keys: readonly MuscleKey[] }) {
  const screen = useScreenStyles()
  if (keys.length === 0) return null
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
      <Text style={[screen.rowTitle, { flex: 1 }]}>
        {title}: {muscleList(keys)}
      </Text>
    </View>
  )
}

type Props = {
  liftId: string
  liftName: string
  /** Null for lifts that have no muscle guide. */
  guide: LiftGuide | null
  onClose: () => void
}

export function LiftGuideModal({ liftId, liftName, guide, onClose }: Props) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  // A height in points: phone browsers do not reliably scroll inside a percentage.
  const { height } = useWindowDimensions()
  const source = guide ? LIFT_VIEWS[liftViewKey(guide)] : undefined
  const muscles = guide ? [...guide.main, ...guide.helpers] : []
  const history = useLiftHistory(liftId)
  const [picked, setPicked] = useState<'progress' | 'form' | null>(null)
  // Your records first, once there are any.
  const tab = picked ?? (history.sets.length > 0 ? 'progress' : 'form')
  const video = formVideo(liftId)

  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View style={screen.modalBackdrop}>
        <View style={[screen.modalCard, { maxHeight: Math.round(height * 0.85) }]}>
          <View style={screen.modalHeader}>
            <View style={screen.rowMain}>
              <Text style={screen.sectionTitle}>{liftName}</Text>
            </View>
            <Pressable accessibilityLabel="Close" accessibilityRole="button" hitSlop={8} onPress={onClose}>
              <X color={colors.textMuted} size={22} strokeWidth={1.75} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 4, backgroundColor: colors.surfaceAlt, borderRadius: 10, padding: 3 }}>
            {(
              [
                ['progress', 'My progress'],
                ['form', 'Form and muscles'],
              ] as const
            ).map(([key, title]) => (
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === key }}
                key={key}
                onPress={() => setPicked(key)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: tab === key ? colors.surface : 'transparent',
                }}
              >
                <Text style={tab === key ? screen.rowTitle : screen.muted}>{title}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView style={[screen.modalScroll, { flexShrink: 1, minHeight: 0 }]}>
            {tab === 'progress' ? (
              <LiftProgress sets={history.sets} loading={history.loading} assisted={isAssisted(liftName)} cardio={isCardio(liftName)} />
            ) : (
            <View style={{ gap: 12 }}>
              {source ? (
                <RotatingBody source={source} label={`3D body showing the muscles ${liftName} trains`} />
              ) : null}
              {video ? (
                <Pressable
                  accessibilityLabel={`Watch form video by ${video.by}`}
                  accessibilityRole="link"
                  hitSlop={8}
                  onPress={() => void Linking.openURL(video.url)}
                  style={({ pressed }) => [
                    screen.iconActionButton,
                    { alignSelf: 'center' },
                    pressed && screen.rowPressed,
                  ]}
                >
                  <Play color={colors.accent} fill={colors.accent} size={18} strokeWidth={2} />
                </Pressable>
              ) : null}
              <View style={{ gap: 6 }}>
                {guide ? (
                  <>
                    <MuscleLine color={MAIN_COLOR} title="Main" keys={guide.main} />
                    <MuscleLine color={HELPER_COLOR} title="Helpers" keys={guide.helpers} />
                  </>
                ) : (
                  <Text style={screen.muted}>No muscle guide for this lift yet.</Text>
                )}
                {muscles.includes('lats') ? (
                  <Text style={screen.muted}>The 3D model has no lats, so they are not shaded.</Text>
                ) : null}
                {muscles.includes('abdominals') ? (
                  <Text style={screen.muted}>The 3D view shades the side abs (obliques).</Text>
                ) : null}
              </View>
              {video ? <Text style={screen.muted}>Video: {video.by}. Needs internet.</Text> : null}
              <Text style={screen.muted}>
                3D anatomy: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP.
              </Text>
            </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
