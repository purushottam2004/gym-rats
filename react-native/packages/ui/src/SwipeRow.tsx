import { useState, type ReactNode } from 'react'
import { Animated, PanResponder, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

const SWIPE_THRESHOLD = 56
const SWIPE_MAX = 88
/** Small horizontal move that still counts if fling velocity is high. */
const SWIPE_FLICK_DX = 24
const SWIPE_FLICK_VX = 0.55
/** Leave the extreme left edge free for the iOS edge-back gesture. */
const EDGE_BACK_ZONE_PX = 28

export type SwipeAction = {
  onSwipe: () => void
  /** Underlay colour behind the row on this side. */
  background: string
  /** Colour of the round chip that grows as you drag. */
  chip: string
  icon: ReactNode
}

type Props = {
  /** Fires when the row is dragged to the right. Leave out to lock that direction. */
  right?: SwipeAction
  /** Fires when the row is dragged to the left. Leave out to lock that direction. */
  left?: SwipeAction
  /** Outer clipping view. */
  style?: StyleProp<ViewStyle>
  /** The row that moves. */
  rowStyle?: StyleProp<ViewStyle>
  children: ReactNode
}

/** A row that swipes sideways to act. Gmail-style underlay icon scales as you drag. */
export function SwipeRow({ right, left, style, rowStyle, children }: Props) {
  const [translateX] = useState(() => new Animated.Value(0))

  const rightScale = translateX.interpolate({
    inputRange: [0, SWIPE_THRESHOLD * 0.45, SWIPE_THRESHOLD, SWIPE_MAX],
    outputRange: [0.55, 0.85, 1.15, 1],
    extrapolate: 'clamp',
  })
  const leftScale = translateX.interpolate({
    inputRange: [-SWIPE_MAX, -SWIPE_THRESHOLD, -SWIPE_THRESHOLD * 0.45, 0],
    outputRange: [1, 1.15, 0.85, 0.55],
    extrapolate: 'clamp',
  })
  const rightOpacity = translateX.interpolate({
    inputRange: [0, 12, SWIPE_THRESHOLD],
    outputRange: [0, 0.55, 1],
    extrapolate: 'clamp',
  })
  const leftOpacity = translateX.interpolate({
    inputRange: [-SWIPE_THRESHOLD, -12, 0],
    outputRange: [1, 0.55, 0],
    extrapolate: 'clamp',
  })

  function shouldClaim(
    event: { nativeEvent: { pageX: number } },
    gesture: { dx: number; dy: number },
  ) {
    if (event.nativeEvent.pageX < EDGE_BACK_ZONE_PX) return false
    if (gesture.dx > 0 ? !right : !left) return false
    return Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25
  }

  function settle() {
    Animated.spring(translateX, {
      toValue: 0,
      friction: 7,
      tension: 80,
      useNativeDriver: true,
    }).start()
  }

  const enabled = right != null || left != null
  const panHandlers = enabled
    ? PanResponder.create({
        onMoveShouldSetPanResponder: shouldClaim,
        // Claim before the parent ScrollView on iOS so the swipe does not die mid-drag.
        onMoveShouldSetPanResponderCapture: shouldClaim,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderMove: (_, gesture) => {
          translateX.setValue(
            Math.max(left ? -SWIPE_MAX : 0, Math.min(right ? SWIPE_MAX : 0, gesture.dx)),
          )
        },
        onPanResponderRelease: (_, gesture) => {
          const flickRight = gesture.dx >= SWIPE_FLICK_DX && gesture.vx >= SWIPE_FLICK_VX
          const flickLeft = gesture.dx <= -SWIPE_FLICK_DX && gesture.vx <= -SWIPE_FLICK_VX
          if (gesture.dx >= SWIPE_THRESHOLD || flickRight) {
            right?.onSwipe()
          } else if (gesture.dx <= -SWIPE_THRESHOLD || flickLeft) {
            left?.onSwipe()
          }
          settle()
        },
        onPanResponderTerminate: settle,
      }).panHandlers
    : {}

  return (
    <View style={[styles.clip, style]}>
      {enabled ? (
        <View style={styles.underlay} pointerEvents="none">
          {right ? (
            <View style={[styles.side, { backgroundColor: right.background }]}>
              <Animated.View
                style={[
                  styles.chip,
                  { backgroundColor: right.chip, opacity: rightOpacity, transform: [{ scale: rightScale }] },
                ]}
              >
                {right.icon}
              </Animated.View>
            </View>
          ) : (
            <View />
          )}
          {left ? (
            <View style={[styles.side, styles.sideEnd, { backgroundColor: left.background }]}>
              <Animated.View
                style={[
                  styles.chip,
                  { backgroundColor: left.chip, opacity: leftOpacity, transform: [{ scale: leftScale }] },
                ]}
              >
                {left.icon}
              </Animated.View>
            </View>
          ) : (
            <View />
          )}
        </View>
      ) : null}
      <Animated.View {...panHandlers} style={[rowStyle, { transform: [{ translateX }] }]}>
        {children}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
  underlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  side: {
    width: SWIPE_MAX + 8,
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sideEnd: {
    alignItems: 'flex-end',
  },
  chip: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
