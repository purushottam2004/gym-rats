import { ProductPicker } from '@rn/forge-products'
import { useRouter } from 'expo-router'
import { Pressable, StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTheme } from '../theme/ThemeProvider'

export default function ForgeHomeScreen() {
  const { colors } = useTheme()
  const router = useRouter()

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.page }]} edges={['top']}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/profile')}
        style={styles.profileLink}
      >
        <Text style={{ color: colors.muted, fontSize: 15 }}>Profile</Text>
      </Pressable>
      <ProductPicker
        colors={{
          page: colors.page,
          ink: colors.ink,
          muted: colors.muted,
          border: colors.line,
          card: colors.card,
          accent: colors.button,
          accentInk: colors.buttonText,
        }}
        onSelect={(id) => {
          if (id === 'diary') router.push('/product/diary')
          else router.push(`/product/${id}`)
        }}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  profileLink: {
    alignSelf: 'flex-end',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 4,
  },
})