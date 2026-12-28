import { getForgeProduct, isForgeProductId, ProductPlaceholder } from '@rn/forge-products'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { useTheme } from '../../theme/ThemeProvider'

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { colors } = useTheme()
  const product = typeof id === 'string' ? getForgeProduct(id) : undefined

  useEffect(() => {
    if (typeof id === 'string' && !isForgeProductId(id)) {
      router.replace('/')
    }
  }, [id, router])

  if (!product) {
    return null
  }

  return (
    <>
      <Stack.Screen options={{ title: product.title }} />
      <ProductPlaceholder
        product={product}
        colors={{ page: colors.page, ink: colors.ink, muted: colors.muted, border: colors.line }}
      />
    </>
  )
}