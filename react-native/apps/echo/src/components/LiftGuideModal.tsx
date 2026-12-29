import { Image } from 'expo-image'
import { X } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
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
const SIDES = [
  { label: 'Front', frame: 0 },
  { label: 'Right', frame: FRAMES / 4 },
  { label: 'Back', frame: FRAMES / 2 },
  { label: 'Left', frame: (FRAMES * 3) / 4 },
]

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
      <Text style={screen.muted}>Drag sideways to turn</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {SIDES.map((side) => (
          <Pressable
            key={side.label}
            accessibilityRole="button"
            accessibilityState={{ selected: frame === side.frame }}
            onPress={() => turnTo(side.frame)}
            style={({ pressed }) => [
              screen.secondaryButton,
              { paddingHorizontal: 12 },
              (pressed || frame === side.frame) && screen.rowPressed,
            ]}
          >
            <Text style={screen.secondaryButtonText}>{side.label}</Text>
          </Pressable>
        ))}
      </View>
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
  liftName: string
  guide: LiftGuide
  onClose: () => void
}

export function LiftGuideModal({ liftName, guide, onClose }: Props) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const source = LIFT_VIEWS[liftViewKey(guide)]
  const muscles = [...guide.main, ...guide.helpers]

  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View style={screen.modalBackdrop}>
        <View style={screen.modalCard}>
          <View style={screen.modalHeader}>
            <View style={screen.rowMain}>
              <Text style={screen.sectionTitle}>{liftName}</Text>
            </View>
            <Pressable accessibilityLabel="Close" accessibilityRole="button" hitSlop={8} onPress={onClose}>
              <X color={colors.textMuted} size={22} strokeWidth={1.75} />
            </Pressable>
          </View>
          <ScrollView style={screen.modalScroll}>
            <View style={{ gap: 12 }}>
              {source ? (
                <RotatingBody source={source} label={`3D body showing the muscles ${liftName} trains`} />
              ) : null}
              <View style={{ gap: 6 }}>
                <MuscleLine color={MAIN_COLOR} title="Main" keys={guide.main} />
                <MuscleLine color={HELPER_COLOR} title="Helpers" keys={guide.helpers} />
                {muscles.includes('lats') ? (
                  <Text style={screen.muted}>The 3D model has no lats, so they are not shaded.</Text>
                ) : null}
                {muscles.includes('abdominals') ? (
                  <Text style={screen.muted}>The 3D view shades the side abs (obliques).</Text>
                ) : null}
              </View>
              <Text style={screen.muted}>
                3D anatomy: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP.
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}
