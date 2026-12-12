import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'

export const colors = {
  page: '#f7f4ef',
  ink: '#1c1917',
  muted: '#6b645c',
  line: '#e7e0d6',
  lineStrong: '#d6d3d1',
  card: '#fff',
  danger: '#b42318',
  switchOff: '#D1D1D6',
  switchOn: '#34C759',
}

export function Screen({
  title,
  onBack,
  children,
  footer,
}: {
  title: string
  onBack?: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        {onBack ? (
          <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <Text style={styles.title}>{title}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  )
}

export function Banner({ text }: { text: string | null }) {
  if (!text) return null
  return <Text style={styles.error}>{text}</Text>
}

export function Field({
  label,
  value,
  onChangeText,
  multiline,
}: {
  label: string
  value: string
  onChangeText: (value: string) => void
  multiline?: boolean
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        multiline={multiline}
        onChangeText={onChangeText}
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
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.secondary}>
      <Text style={[styles.secondaryText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  )
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator />
    </View>
  )
}

export function useBack() {
  const router = useRouter()
  return () => {
    if (router.canGoBack()) router.back()
    else router.replace('/threads')
  }
}

export function cardStyle(extra?: StyleProp<ViewStyle>) {
  return [styles.card, extra]
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  header: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  back: { alignSelf: 'flex-start' },
  backText: { color: colors.ink, fontWeight: '600' },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  content: { padding: 20, gap: 12, paddingBottom: 32 },
  footer: { padding: 20, paddingTop: 0 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: '#44403c' },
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
  inputMulti: { minHeight: 120, textAlignVertical: 'top' },
  primary: {
    backgroundColor: colors.ink,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  secondary: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  secondaryText: { color: colors.ink, fontWeight: '600' },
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
  loading: { paddingVertical: 24, alignItems: 'center' },
})
