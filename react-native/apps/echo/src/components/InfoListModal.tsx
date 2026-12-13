import { X } from 'lucide-react-native'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useScreenStyles } from '../theme/ThemeProvider'
import { InfoButton } from './InfoButton'

export type InfoListRow = {
  key: string
  label: string
  value: string
  /** When set, shows an info button on the far right of the row. */
  onInfo?: () => void
}

type Props = {
  visible: boolean
  title: string
  subtitle?: string
  rows: InfoListRow[]
  emptyMessage: string
  /** Second list, shown only when it has rows. Used for composition parts. */
  followTitle?: string
  followRows?: InfoListRow[]
  onClose: () => void
}

function InfoRows({ rows }: { rows: InfoListRow[] }) {
  const screen = useScreenStyles()
  return (
    <View style={screen.card}>
      {rows.map((row, index) => (
        <View key={row.key} style={[screen.row, index === 0 && screen.rowFirst]}>
          <Text style={[screen.rowTitle, screen.rowMain]}>{row.label}</Text>
          {row.onInfo ? (
            <View style={screen.choiceTrail}>
              {row.value ? <Text style={screen.rowMeta}>{row.value}</Text> : null}
              <InfoButton onPress={row.onInfo} />
            </View>
          ) : (
            <Text style={screen.rowMeta}>{row.value}</Text>
          )}
        </View>
      ))}
    </View>
  )
}

export function InfoListModal({
  visible,
  title,
  subtitle,
  rows,
  emptyMessage,
  followTitle,
  followRows,
  onClose,
}: Props) {
  const screen = useScreenStyles()
  const follow = followRows ?? []
  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={screen.modalBackdrop}>
        <View style={screen.modalCard}>
          <View style={screen.modalHeader}>
            <View style={screen.rowMain}>
              <Text style={screen.sectionTitle}>{title}</Text>
              {subtitle ? <Text style={screen.muted}>{subtitle}</Text> : null}
            </View>
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              hitSlop={8}
              onPress={onClose}
            >
              <X color="#78716c" size={22} strokeWidth={1.75} />
            </Pressable>
          </View>
          <ScrollView style={screen.modalScroll}>
            <View style={{ gap: 12 }}>
              {rows.length > 0 ? (
                <InfoRows rows={rows} />
              ) : (
                <View style={screen.card}>
                  <View style={[screen.row, screen.rowFirst]}>
                    <Text style={screen.muted}>{emptyMessage}</Text>
                  </View>
                </View>
              )}
              {follow.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text style={screen.label}>{followTitle}</Text>
                  <InfoRows rows={follow} />
                </View>
              ) : null}
            </View>
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [screen.secondaryButton, pressed && screen.rowPressed]}
          >
            <Text style={screen.secondaryButtonText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}
