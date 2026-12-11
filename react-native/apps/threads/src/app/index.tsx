import { ActivityIndicator, StyleSheet, View } from 'react-native'

export default function Index() {
  return (
    <View style={styles.centered}>
      <ActivityIndicator />
    </View>
  )
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f7f4ef',
  },
})
