import { useRouter } from 'expo-router'
import { useDiaryRoutes } from '../navigation/diaryRoutes'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { useAccountProfile } from '../lib/useAccountProfile'
import { useTheme } from '../theme/ThemeProvider'
import { ProfileAvatar } from './ProfileAvatar'

function HeaderButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      style={styles.hit}
    >
      {children}
    </Pressable>
  )
}

export function SearchButton() {
  const router = useRouter()
  const routes = useDiaryRoutes()
  const { colors } = useTheme()
  const stroke = { stroke: colors.ink, strokeWidth: 2, strokeLinecap: 'round' as const }
  return (
    <HeaderButton label="Search" onPress={() => router.push(routes.search)}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Circle cx={11} cy={11} r={6.5} {...stroke} />
        <Path d="m16 16 4.5 4.5" {...stroke} />
      </Svg>
    </HeaderButton>
  )
}

/** Same trailing control as the other apps: a 28px circle that opens Profile. */
export function ProfileAvatarButton() {
  const router = useRouter()
  const routes = useDiaryRoutes()
  const { name, path } = useAccountProfile()
  return (
    <HeaderButton label="Open profile" onPress={() => router.push(routes.profile)}>
      <ProfileAvatar name={name} path={path} size={28} />
    </HeaderButton>
  )
}

const styles = StyleSheet.create({
  hit: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
})
