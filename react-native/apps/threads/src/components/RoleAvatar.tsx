import { Image } from 'expo-image'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { storageImageUrl } from '../lib/db'
import { useChrome } from '../ui/chrome'

export function RoleAvatar({
  name,
  path,
  size,
  full = false,
  bucket = 'role-images',
}: {
  name: string
  path: string | null
  size: number
  /** Role screen: the whole photo, not a circular crop. */
  full?: boolean
  bucket?: string
}) {
  const { colors } = useChrome()
  const uri = storageImageUrl(bucket, path)
  const initial = (name.trim().charAt(0) || '?').toUpperCase()
  const [ratio, setRatio] = useState(1)
  if (uri && full) {
    return (
      <Image
        accessibilityLabel={`${name} photo`}
        contentFit="contain"
        onLoad={(event) => {
          const width = event.source.width
          const height = event.source.height
          if (width > 0 && height > 0) setRatio(width / height)
        }}
        source={{ uri }}
        style={{ width: '100%', aspectRatio: ratio, borderRadius: 12, backgroundColor: colors.page }}
      />
    )
  }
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
        width: full ? '100%' : size,
        height: full ? 220 : size,
        borderRadius: full ? 12 : size / 2,
        backgroundColor: colors.line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: colors.ink, fontWeight: '700', fontSize: full ? 48 : Math.round(size * 0.4) }}>
        {initial}
      </Text>
    </View>
  )
}
