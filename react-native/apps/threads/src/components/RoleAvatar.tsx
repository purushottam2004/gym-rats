import { Image } from 'expo-image'
import { Text, View } from 'react-native'
import { roleImageUrl } from '../lib/db'
import { colors } from '../ui/chrome'

export function RoleAvatar({
  name,
  path,
  size,
}: {
  name: string
  path: string | null
  size: number
}) {
  const uri = roleImageUrl(path)
  const initial = (name.trim().charAt(0) || '?').toUpperCase()
  if (uri) {
    return (
      <Image
        accessibilityLabel={`${name} photo`}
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
