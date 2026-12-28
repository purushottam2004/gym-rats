import { StyleSheet, Text, View } from 'react-native'
import type { ForgeProduct } from './products'

export type PlaceholderColors = {
  page: string
  ink: string
  muted: string
  border: string
}

type Props = {
  product: ForgeProduct
  colors: PlaceholderColors
}

export function ProductPlaceholder({ product, colors }: Props) {
  return (
    <View style={[styles.wrap, { backgroundColor: colors.page }]}>
      <Text style={[styles.title, { color: colors.ink }]}>{product.title}</Text>
      <Text style={[styles.body, { color: colors.muted }]}>
        This section will load from the shared <Text style={styles.code}>@rn/product-{product.id}</Text> package.
        Standalone {product.title} installs stay unchanged.
      </Text>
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
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
  },
  code: {
    fontFamily: 'monospace',
    fontSize: 14,
  },
})