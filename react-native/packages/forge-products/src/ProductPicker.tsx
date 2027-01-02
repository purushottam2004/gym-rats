import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import { FORGE_PRODUCTS, type ForgeProductId } from './products'

export type ProductPickerColors = {
  ink: string
  border: string
}

type Props = {
  colors: ProductPickerColors
  /** Each app's own icon; the host supplies them because the files live with the apps. */
  icons: Record<ForgeProductId, ImageSourcePropType>
  onSelect: (id: ForgeProductId) => void
}

const ICON = 96

/** The apps as icons, two to a row, each with its name below. */
export function ProductPicker({ colors, icons, onSelect }: Props) {
  return (
    <View style={styles.grid}>
      {FORGE_PRODUCTS.map((product) => (
        <Pressable
          key={product.id}
          accessibilityRole="button"
          accessibilityLabel={`Open ${product.title}`}
          onPress={() => onSelect(product.id)}
          style={({ pressed }) => [styles.app, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Image source={icons[product.id]} style={[styles.icon, { borderColor: colors.border }]} />
          <Text style={[styles.name, { color: colors.ink }]}>{product.title}</Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: {
    width: 2 * ICON + 56,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 36,
  },
  app: {
    width: ICON,
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    width: ICON,
    height: ICON,
    borderRadius: 22,
    borderWidth: 1,
  },
  name: {
    fontSize: 15,
    fontWeight: '500',
  },
})
