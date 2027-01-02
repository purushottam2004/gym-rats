import { ProductPicker, type ForgeProductId } from '@rn/forge-products'
import { useRouter, type Href } from 'expo-router'
import { StyleSheet, View, type ImageSourcePropType } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ProfileButton } from '../components/ProfileButton'
import { APP_HOME } from '../lib/appHome'
import { useTheme } from '../theme/ThemeProvider'

/** Each app's own home-screen icon, read from the app so the two never differ. */
const ICONS: Record<ForgeProductId, ImageSourcePropType> = {
  echo: require('../../../echo/assets/icon.png'),
  threads: require('../../../threads/assets/icon.png'),
  assets: require('../../../assets/assets/icon.png'),
  diary: require('../../../diary/assets/icon.png'),
}

export default function ForgeHomeScreen() {
  const { colors } = useTheme()
  const router = useRouter()

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.page }]}>
      <View style={styles.top}>
        <ProfileButton onPress={() => router.push('/forge-profile' as Href)} />
      </View>
      <View style={styles.middle}>
        <ProductPicker
          colors={{ ink: colors.ink, border: colors.line }}
          icons={ICONS}
          onSelect={(id) => router.push(APP_HOME[id])}
        />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  top: {
    alignItems: 'flex-end',
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
