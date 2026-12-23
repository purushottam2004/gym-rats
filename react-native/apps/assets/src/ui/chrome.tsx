import { useMemo, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { AppColors } from '../theme/colors'
import { useTheme } from '../theme/ThemeProvider'

export function useChrome() {
  const { colors } = useTheme()
  const styles = useMemo(() => createStyles(colors), [colors])
  return { colors, styles }
}

export function Screen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const { styles } = useChrome()
  return (
    <SafeAreaView edges={['bottom']} style={styles.page}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  )
}

export function Banner({ text }: { text: string | null }) {
  const { styles } = useChrome()
  if (!text) return null
  return <Text style={styles.error}>{text}</Text>
}

export function Field({
  label,
  value,
  onChangeText,
  multiline,
  keyboardType,
  autoCapitalize,
  placeholder,
  autoFocus,
}: {
  label: string
  value: string
  onChangeText: (value: string) => void
  multiline?: boolean
  keyboardType?: KeyboardTypeOptions
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  placeholder?: string
  autoFocus?: boolean
}) {
  const { colors, styles } = useChrome()
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        autoFocus={autoFocus}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={[styles.input, multiline && styles.inputMulti]}
        value={value}
      />
    </View>
  )
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  const { styles } = useChrome()
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.primary, disabled && styles.disabled]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  )
}

export function SecondaryButton({
  label,
  onPress,
  danger,
}: {
  label: string
  onPress: () => void
  danger?: boolean
}) {
  const { styles } = useChrome()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.secondary}>
      <Text style={[styles.secondaryText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  )
}

export function Loading() {
  const { styles, colors } = useChrome()
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.ink} />
    </View>
  )
}

function createStyles(colors: AppColors) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.page },
    header: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
    title: { fontSize: 28, fontWeight: '700', color: colors.ink },
    content: { padding: 20, gap: 12, paddingBottom: 32 },
    footer: { padding: 20, paddingTop: 0 },
    field: { gap: 6 },
    label: { fontSize: 13, fontWeight: '600', color: colors.label },
    input: {
      borderWidth: 1,
      borderColor: colors.lineStrong,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 16,
      backgroundColor: colors.card,
      color: colors.ink,
    },
    inputMulti: { minHeight: 120, textAlignVertical: 'top' as const },
    primary: {
      backgroundColor: colors.button,
      borderRadius: 8,
      paddingVertical: 12,
      alignItems: 'center' as const,
    },
    primaryText: { color: colors.buttonText, fontWeight: '600' as const, fontSize: 16 },
    secondary: {
      borderWidth: 1,
      borderColor: colors.lineStrong,
      borderRadius: 8,
      paddingVertical: 12,
      alignItems: 'center' as const,
      backgroundColor: colors.card,
    },
    secondaryText: { color: colors.ink, fontWeight: '600' as const },
    disabled: { opacity: 0.45 },
    error: { color: colors.danger },
    dangerText: { color: colors.danger },
    muted: { color: colors.muted, fontSize: 15 },
    card: {
      backgroundColor: colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 14,
      gap: 4,
    },
    loading: { paddingVertical: 24, alignItems: 'center' as const },
  })
}
