import { Pressable, Text, StyleSheet } from 'react-native'
import { formatQuantity, type Account } from '../lib/model'
import { useChrome } from '../ui/chrome'

/** One line: what and where on the left, how much on the right. */
export function AccountRow({ account, onPress }: { account: Account; onPress: () => void }) {
  const { colors } = useChrome()
  const where = account.location.trim()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}
    >
      <Text numberOfLines={1} style={[styles.name, { color: colors.ink }]}>
        {account.name}
        {where ? <Text style={[styles.where, { color: colors.muted }]}>  {where}</Text> : null}
      </Text>
      <Text style={[styles.quantity, { color: colors.ink }]}>
        {formatQuantity(account.quantity, account.unit)}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
  where: { fontSize: 13, fontWeight: '400' },
  quantity: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
})
