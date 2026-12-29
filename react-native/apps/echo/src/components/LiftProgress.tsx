import { useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg'
import { liftProgress, setText, setsText, type HistorySet, type Session } from '../lib/liftProgress'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'

type Metric = 'strength' | 'weight' | 'total'

const PAGE = 3
const WIDTH = 300
const POINTS = 20
/** Without this the web graph falls back to a serif font. */
const FONT = Platform.OS === 'web' ? 'system-ui, sans-serif' : undefined

export function sessionDate(day: string): string {
  const date = new Date(`${day}T12:00:00`)
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : ('numeric' as const)
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year })
}

const round = (value: number) => Math.round(value * 10) / 10

function Graph({ sessions, value, unit }: { sessions: Session[]; value: (s: Session) => number; unit: string }) {
  const { colors } = useTheme()
  // Oldest on the left.
  const shown = sessions.slice(0, POINTS).reverse()
  const values = shown.map(value)
  const low = Math.min(...values)
  const range = Math.max(...values) - low
  const x = (i: number) => (shown.length === 1 ? WIDTH / 2 : 30 + (i * (WIDTH - 60)) / (shown.length - 1))
  const y = (v: number) => (range === 0 ? 50 : 76 - ((v - low) / range) * 52)
  const labelled = new Set([0, shown.length - 1, values.indexOf(Math.max(...values))])

  return (
    <Svg
      accessibilityLabel={`From ${round(values[0]!)} to ${round(values[values.length - 1]!)} ${unit}`}
      viewBox={`0 0 ${WIDTH} 112`}
      width="100%"
      height={112}
    >
      <Line x1={12} y1={90} x2={WIDTH - 12} y2={90} stroke={colors.border} />
      <Polyline
        points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
        fill="none"
        stroke={colors.accent}
        strokeWidth={2}
      />
      {values.map((v, i) => (
        <Circle key={shown[i]!.day} cx={x(i)} cy={y(v)} r={shown[i]!.record ? 5 : 3.5} fill={colors.accent} />
      ))}
      {[...labelled].map((i) => (
        <SvgText key={i} x={x(i)} y={y(values[i]!) - 10} fontFamily={FONT} fontSize={11} textAnchor="middle" fill={colors.textMuted}>
          {`${round(values[i]!)} ${unit}`}
        </SvgText>
      ))}
      {[...new Set([0, shown.length - 1])].map((i) => (
        <SvgText key={i} x={x(i)} y={106} fontFamily={FONT} fontSize={11} textAnchor="middle" fill={colors.textMuted}>
          {sessionDate(shown[i]!.day)}
        </SvgText>
      ))}
    </Svg>
  )
}

function Tile({ title, value, note }: { title: string; value: string; note: string }) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: 10, padding: 8, gap: 2 }}>
      <Text style={[screen.muted, { fontSize: 12 }]}>{title}</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={[screen.rowTitle, { fontSize: 17 }]}>
        {value}
      </Text>
      <Text style={[screen.muted, { fontSize: 11 }]}>{note}</Text>
    </View>
  )
}

type Props = { sets: HistorySet[]; loading: boolean; assisted: boolean; cardio: boolean }

/** Time walked per day; weights and records do not apply. */
function CardioProgress({ sets }: { sets: HistorySet[] }) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const [count, setCount] = useState(PAGE)
  const sessions = liftProgress(sets)!.sessions
  const minutes = (s: Session) => s.sets.reduce((sum, set) => sum + (set.minutes ?? 0), 0)

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Tile title="Longest day" value={`${Math.max(...sessions.map(minutes))} min`} note="all sets" />
        <Tile title="Total" value={`${sessions.reduce((sum, s) => sum + minutes(s), 0)} min`} note="all time" />
        <Tile title="Walked" value={`${sessions.length}`} note={sessions.length === 1 ? 'day' : 'days'} />
      </View>
      <View>
        <Graph sessions={sessions} value={minutes} unit="min" />
        <Text style={[screen.muted, { fontSize: 12 }]}>Minutes each day.</Text>
      </View>
      {sessions.slice(0, count).map((session) => (
        <View key={session.day} style={{ borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 8, gap: 2 }}>
          <Text style={screen.rowTitle}>{sessionDate(session.day)}</Text>
          {session.sets.map((set) => (
            <Text key={set.id} style={screen.muted}>{setText(set)}</Text>
          ))}
        </View>
      ))}
      {sessions.length > count ? (
        <Pressable accessibilityRole="button" onPress={() => setCount(count + PAGE)}>
          <Text style={{ color: colors.accent }}>Show older</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

export function LiftProgress({ sets: all, loading, assisted, cardio }: Props) {
  // Treadmill entries made before time was recorded have nothing to show here.
  const sets = cardio ? all.filter((set) => set.minutes != null) : all
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const [picked, setPicked] = useState<Metric>('strength')
  const [count, setCount] = useState(PAGE)
  const progress = liftProgress(sets, assisted)

  if (!progress) {
    return (
      <Text style={screen.muted}>
        {loading ? 'Loading your history…' : 'No sets logged for this lift yet.'}
      </Text>
    )
  }

  if (cardio) return <CardioProgress sets={sets} />

  const { sessions, best, weighted, change } = progress
  const heaviest = assisted
    ? best
    : sets.reduce((a, b) => (b.loadKg > a.loadKg || (b.loadKg === a.loadKg && b.day < a.day) ? b : a))
  const metric: Metric = assisted || !weighted ? 'strength' : picked
  const graph = assisted
    ? { value: (s: Session) => s.best.loadKg, unit: 'kg', hint: 'Help used. Lower is better.' }
    : !weighted
      ? { value: (s: Session) => s.strength, unit: 'reps', hint: 'Most reps in a set.' }
      : metric === 'weight'
        ? { value: (s: Session) => s.best.loadKg, unit: 'kg', hint: 'Heaviest weight each day.' }
        : metric === 'total'
          ? { value: (s: Session) => s.totalKg, unit: 'kg', hint: 'Weight × reps, all sets added up.' }
          : { value: (s: Session) => s.strength, unit: 'kg', hint: 'Estimated one-rep max, from weight and reps.' }

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Tile
          title={assisted ? 'Least help' : 'Heaviest'}
          value={weighted ? `${heaviest.loadKg} kg` : `${best.reps} reps`}
          note={sessionDate(weighted ? heaviest.day : best.day)}
        />
        <Tile title="Best set" value={weighted ? `${best.loadKg} × ${best.reps}` : `${best.reps}`} note={sessionDate(best.day)} />
        {change === null ? (
          <Tile title="Trained" value={`${sessions.length}`} note={sessions.length === 1 ? 'day' : 'days'} />
        ) : (
          <Tile
            title="Strength"
            value={`${change > 0 ? '+' : ''}${change}%`}
            note={`since ${sessionDate(sessions[sessions.length - 1]!.day)}`}
          />
        )}
      </View>

      {!assisted && weighted ? (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(
            [
              ['strength', 'Strength'],
              ['weight', 'Top weight'],
              ['total', 'Total lifted'],
            ] as const
          ).map(([key, title]) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: metric === key }}
              key={key}
              onPress={() => setPicked(key)}
              style={{
                borderWidth: 1,
                borderColor: metric === key ? colors.accentSoftBorder : colors.border,
                backgroundColor: metric === key ? colors.accentSoft : 'transparent',
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text style={[screen.muted, metric === key && { color: colors.accent }]}>{title}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View>
        <Graph sessions={sessions} value={graph.value} unit={graph.unit} />
        <Text style={[screen.muted, { fontSize: 12 }]}>{graph.hint}</Text>
      </View>

      <View style={{ gap: 10 }}>
        {sessions.slice(0, count).map((session) => (
          <View key={session.day} style={{ borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 8, gap: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={screen.rowTitle}>{sessionDate(session.day)}</Text>
              {session.record ? <Text style={{ color: colors.accent }}>Record</Text> : null}
            </View>
            <Text style={screen.muted}>{setsText(session.sets)}</Text>
          </View>
        ))}
        {sessions.length > count ? (
          <Pressable accessibilityRole="button" onPress={() => setCount(count + PAGE)}>
            <Text style={{ color: colors.accent }}>Show older</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}
