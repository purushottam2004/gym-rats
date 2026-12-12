import { Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ProfileAvatarButton } from '../components/ProfileAvatarButton'
import { useChrome } from '../ui/chrome'

export default function HomeScreen() {
  const { styles } = useChrome()

  return (
    <SafeAreaView style={styles.page}>
      <View style={header.row}>
        <Text style={styles.title}>Assets</Text>
        <ProfileAvatarButton />
      </View>
    </SafeAreaView>
  )
}

const header = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
}
