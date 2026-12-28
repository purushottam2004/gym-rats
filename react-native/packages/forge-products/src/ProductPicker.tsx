import { Pressable, StyleSheet, Text, View } from 'react-native'
import { FORGE_PRODUCTS, type ForgeProductId } from './products'

export type ProductPickerColors = {
  page: string
  ink: string
  muted: string
  border: string
  card: string
  accent: string
  accentInk: string
}

type Props = {
  colors: ProductPickerColors
  onSelect: (id: ForgeProductId) => void
}

export function ProductPicker({ colors, onSelect }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={[styles.kicker, { color: colors.muted }]}>Forge</Text>
      <Text style={[styles.title, { color: colors.ink }]}>Choose an app</Text>
      <Text style={[styles.lede, { color: colors.muted }]}>
        One install on your phone. Product screens will mount here as packages land — no duplicate code in Forge.
      </Text>
      <View style={styles.grid}>
        {FORGE_PRODUCTS.map((product) => (
          <Pressable
            key={product.id}
            accessibilityRole="button"
            accessibilityLabel={`Open ${product.title}`}
            onPress={() => onSelect(product.id)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: pressed ? 0.92 : 1,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.ink }]}>{product.title}</Text>
            <Text style={[styles.cardSubtitle, { color: colors.muted }]}>{product.subtitle}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    padding: 24,
    gap: 12,
    justifyContent: 'center',
  },
  kicker: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  lede: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  grid: {
    gap: 12,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  cardSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
})