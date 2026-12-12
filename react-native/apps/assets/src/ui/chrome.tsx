import { useMemo, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { AppColors } from '../theme/colors'
import { useTheme } from '../theme/ThemeProvider'

export function useChrome() {
  const { colors } = useTheme()
  const styles = useMemo(() => createStyles(colors), [colors])
  return { colors, styles }
}

export function Screen({ children }: { children: ReactNode }) {
  const { styles } = useChrome()
  return (
    <SafeAreaView edges={['bottom']} style={styles.page}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

export function SecondaryButton({
  label,
  onPress,
}: {
  label: string
  onPress: () => void
}) {
  const { styles } = useChrome()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.secondary}>
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  )
}

function createStyles(colors: AppColors) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.page },
    title: { fontSize: 28, fontWeight: '700', color: colors.ink },
    content: { padding: 20, gap: 12, paddingBottom: 32 },
    label: { fontSize: 13, fontWeight: '600', color: colors.label },
    secondary: {
      borderWidth: 1,
      borderColor: colors.lineStrong,
      borderRadius: 8,
      paddingVertical: 12,
      alignItems: 'center',
      backgroundColor: colors.card,
    },
    secondaryText: { color: colors.ink, fontWeight: '600' },
    muted: { color: colors.muted, fontSize: 15 },
    card: {
      backgroundColor: colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 14,
      gap: 4,
    },
    error: { color: colors.danger },
  })
}
