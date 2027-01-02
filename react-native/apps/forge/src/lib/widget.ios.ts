import { FORGE_PRODUCTS, type ForgeProductId } from '@rn/forge-products'
import { Asset } from 'expo-asset'
import { File, Paths } from 'expo-file-system'
import * as Linking from 'expo-linking'

const GROUP = 'group.com.purushottam.gymrats.forge'

const ICONS: Record<ForgeProductId, number> = {
  echo: require('../../assets/widget/echo.png'),
  threads: require('../../assets/widget/threads.png'),
  assets: require('../../assets/widget/assets.png'),
  diary: require('../../assets/widget/diary.png'),
}

/**
 * Hand the widget its layout, links and icons. The extension cannot read the app's
 * bundle, so the icons are copied into the folder the two share.
 */
export async function syncAppsWidget(): Promise<void> {
  try {
    const shared = Paths.appleSharedContainers[GROUP]
    if (!shared) return
    const apps = await Promise.all(
      FORGE_PRODUCTS.map(async ({ id, title }) => {
        const asset = await Asset.fromModule(ICONS[id]).downloadAsync()
        const icon = new File(shared, `widget-${id}.png`)
        await new File(asset.localUri ?? asset.uri).copy(icon, { overwrite: true })
        return { title, url: Linking.createURL(`open/${id}`), icon: icon.uri }
      }),
    )
    const widget = (await import('../widgets/ForgeAppsWidget')).default
    widget.updateSnapshot({ apps })
  } catch (error) {
    console.warn('[forge] widget update failed:', error instanceof Error ? error.message : error)
  }
}
