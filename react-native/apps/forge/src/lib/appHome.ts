import type { ForgeProductId } from '@rn/forge-products'
import type { Href } from 'expo-router'

/** Where each app starts. Assets' first tab sits at `/`, so it is named by its group. */
export const APP_HOME: Record<ForgeProductId, Href> = {
  echo: '/diet' as Href,
  threads: '/threads' as Href,
  assets: '/(assets)/(tabs)' as Href,
  diary: '/product/diary' as Href,
}
