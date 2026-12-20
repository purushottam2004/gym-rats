import { Pressable, Text, StyleSheet } from 'react-native'
import { formatQuantity, kindLabel, STATUS_LABEL, type Account, type CustomKind } from '../lib/model'
import { useChrome } from '../ui/chrome'

export function AccountRow({
  account,
  kinds,
  onPress,
}: {
  account: Account
  kinds: CustomKind[]
  onPress: () => void
}) {
  const { colors } = useChrome()
  const where = account.location.trim()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}
    >
      <Text style={[styles.name, { color: colors.ink }]}>{account.name}</Text>
      <Text style={[styles.quantity, { color: colors.ink }]}>
        {formatQuantity(account.quantity, account.unit)}
      </Text>
      <Text style={{ color: colors.muted }}>
        {STATUS_LABEL[account.status]} · {kindLabel(account.kind, kinds)}
        {where ? ` · ${where}` : ''}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  name: { fontSize: 17, fontWeight: '700' },
  quantity: { fontSize: 16, fontWeight: '600' },
})
