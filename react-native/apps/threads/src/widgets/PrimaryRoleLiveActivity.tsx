import { Image, Text, VStack } from '@expo/ui/swift-ui'
import { font, foregroundStyle, padding } from '@expo/ui/swift-ui/modifiers'
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets'

export type PrimaryRoleLiveActivityProps = {
  roleName: string
  /** Short label under the name, e.g. "Primary role". */
  subtitle: string
}

/**
 * Dynamic Island + Lock Screen presentation for the user's primary personality.
 * Must stay free of React hooks / app imports — `'widget'` runs in isolation.
 */
const PrimaryRoleLiveActivityLayout = (
  props: PrimaryRoleLiveActivityProps,
  environment: LiveActivityEnvironment,
) => {
  'widget'
  const accent = environment.isLuminanceReduced ? '#FFFFFF' : '#F5F2EC'
  const muted = environment.isLuminanceReduced ? '#DDDDDD' : '#A8A29E'

  return {
    banner: (
      <VStack modifiers={[padding({ all: 12 })]}>
        <Text modifiers={[font({ weight: 'bold', size: 17 }), foregroundStyle(accent)]}>
          {props.roleName}
        </Text>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(muted)]}>{props.subtitle}</Text>
      </VStack>
    ),
    compactLeading: <Image systemName="person.fill" color={accent} />,
    compactTrailing: (
      <Text modifiers={[font({ weight: 'semibold', size: 14 }), foregroundStyle(accent)]}>
        {props.roleName}
      </Text>
    ),
    minimal: <Image systemName="person.fill" color={accent} />,
    expandedLeading: (
      <VStack modifiers={[padding({ all: 8 })]}>
        <Image systemName="person.fill" color={accent} />
      </VStack>
    ),
    expandedTrailing: (
      <VStack modifiers={[padding({ all: 8 })]}>
        <Text modifiers={[font({ weight: 'bold', size: 16 }), foregroundStyle(accent)]}>
          {props.roleName}
        </Text>
      </VStack>
    ),
    expandedBottom: (
      <VStack modifiers={[padding({ all: 8 })]}>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(muted)]}>{props.subtitle}</Text>
      </VStack>
    ),
  }
}

export default createLiveActivity('PrimaryRoleLiveActivity', PrimaryRoleLiveActivityLayout)
