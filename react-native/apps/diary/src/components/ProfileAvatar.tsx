import { Image, Text, View } from 'react-native'
import { avatarUrl } from '../lib/profile'
import { useTheme } from '../theme/ThemeProvider'

/** The account photo, or the first letter of the name, as in the other Forge apps. */
export function ProfileAvatar({ name, path, size }: { name: string; path: string | null; size: number }) {
  const { colors } = useTheme()
  const uri = avatarUrl(path)
  const circle = { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.line }

  if (uri) {
    return <Image accessibilityLabel={`${name || 'Profile'} photo`} source={{ uri }} style={circle} />
  }
  return (
    <View style={[circle, { alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: colors.ink, fontWeight: '700', fontSize: Math.round(size * 0.4) }}>
        {(name.charAt(0) || '?').toUpperCase()}
      </Text>
    </View>
  )
}
