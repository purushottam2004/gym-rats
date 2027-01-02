import { HStack, Image, Link, Text, VStack } from '@expo/ui/swift-ui'
import {
  containerBackground,
  cornerRadius,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  resizable,
} from '@expo/ui/swift-ui/modifiers'
import { createWidget, type WidgetEnvironment } from 'expo-widgets'

export type ForgeAppsWidgetProps = {
  apps: { title: string; url: string; icon: string }[]
}

/**
 * One row of the four apps, each a link of its own.
 * Must stay free of React hooks / app imports: `'widget'` runs on its own inside the extension.
 */
const ForgeAppsLayout = (props: ForgeAppsWidgetProps, environment: WidgetEnvironment) => {
  'widget'
  const dark = environment.colorScheme === 'dark'
  const page = dark ? '#1c1917' : '#f7f4ef'
  const ink = dark ? '#fafaf9' : '#1c1917'

  return (
    <HStack spacing={4} modifiers={[containerBackground(page, 'widget')]}>
      {(props.apps ?? []).map((app) => (
        <Link key={app.url} destination={app.url}>
          <VStack spacing={8} modifiers={[frame({ maxWidth: 1000, maxHeight: 1000 })]}>
            <Image uiImage={app.icon} modifiers={[resizable(), frame({ width: 56, height: 56 }), cornerRadius(13)]} />
            <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle(ink), lineLimit(1)]}>
              {app.title}
            </Text>
          </VStack>
        </Link>
      ))}
    </HStack>
  )
}

/** The name must match the widget in app.json. */
export default createWidget('ForgeApps', ForgeAppsLayout)
