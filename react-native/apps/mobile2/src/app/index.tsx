import { Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@rn/auth'
import { HelloButton } from '../components/HelloButton'

export default function HomeScreen() {
  const { session, signOut } = useAuth()

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Mobile2</Text>
          <Text style={styles.subtitle}>
            Signed in as <Text style={styles.email}>{session?.user?.email}</Text>
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => void signOut()}
          style={styles.signOut}
        >
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Backend</Text>
        <Text style={styles.sectionBody}>
          Call the authenticated <Text style={styles.code}>/api/v1/hello</Text> endpoint.
        </Text>
        <HelloButton />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#f7f4ef',
    padding: 24,
    gap: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1c1917',
  },
  subtitle: {
    color: '#6b645c',
    fontSize: 15,
  },
  email: {
    fontWeight: '600',
    color: '#1c1917',
  },
  signOut: {
    borderWidth: 1,
    borderColor: '#d6d3d1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  signOutText: {
    color: '#1c1917',
    fontWeight: '600',
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1c1917',
  },
  sectionBody: {
    color: '#6b645c',
    marginBottom: 8,
  },
  code: {
    fontFamily: 'ui-monospace',
    color: '#1c1917',
  },
})

