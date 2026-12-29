import { Text, View } from 'react-native'
import { isCardio, bestOf, isAssisted, liftProgress, setText, setsText } from '../lib/liftProgress'
import { useLiftHistory } from '../lib/useLiftHistory'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'
import { sessionDate } from './LiftProgress'

type Props = { liftId: string | null; liftName: string; day: string }

/** What you did last time and your record, shown while adding a set. */
export function LiftLastTime({ liftId, liftName, day }: Props) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const { sets } = useLiftHistory(liftId)
  const assisted = isAssisted(liftName)
  const best = bestOf(sets, assisted)
  const last = liftProgress(sets.filter((set) => set.day < day), assisted)?.sessions[0]
  // Walking has no record to beat.
  const cardio = isCardio(liftName)
  if (!best || (cardio && !last)) return null

  return (
    <View style={{ backgroundColor: colors.accentSoft, borderRadius: 10, padding: 10, gap: 2 }}>
      {last ? (
        <Text style={screen.body}>
          Last time ({sessionDate(last.day)}): {setsText(last.sets)}
        </Text>
      ) : null}
      {cardio ? null : <Text style={screen.body}>Record: {setText(best)}</Text>}
    </View>
  )
}
