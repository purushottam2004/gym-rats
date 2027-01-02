import { isForgeProductId } from '@rn/forge-products'
import { useLocalSearchParams, useRouter, type Href } from 'expo-router'
import { useEffect } from 'react'
import { APP_HOME } from '../../lib/appHome'

/** `forge://open/<app>`, the home screen widget's link: the picker, then the app on top of it. */
export default function OpenApp() {
  const { app } = useLocalSearchParams<{ app: string }>()
  const router = useRouter()

  useEffect(() => {
    router.dismissTo('/apps' as Href)
    if (typeof app === 'string' && isForgeProductId(app)) router.push(APP_HOME[app])
  }, [app, router])

  return null
}
