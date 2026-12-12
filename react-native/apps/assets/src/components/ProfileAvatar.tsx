import { Image } from 'expo-image'
import { Text, View } from 'react-native'
import { avatarUrl } from '../lib/profile'
import { useChrome } from '../ui/chrome'

export function ProfileAvatar({
  name,
  path,
  size,
}: {
  name: string
  path: string | null
  size: number
}) {
  const { colors } = useChrome()
  const uri = avatarUrl(path)
  const initial = (name.trim().charAt(0) || '?').toUpperCase()
  if (uri) {
    return (
      <Image
        accessibilityLabel={`${name || 'Profile'} photo`}
        contentFit="cover"
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.line }}
      />
    )
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: colors.ink, fontWeight: '700', fontSize: Math.round(size * 0.4) }}>{initial}</Text>
    </View>
  )
}
