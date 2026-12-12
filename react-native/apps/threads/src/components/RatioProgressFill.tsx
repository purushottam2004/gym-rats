import { useState } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'

/** Left-to-right fill, same measurement as Echo's habit and chapter rows. */
export function RatioProgressFill({ ratio, color }: { ratio: number; color: string }) {
  const [trackWidth, setTrackWidth] = useState(0)
  if (!(ratio > 0)) return null
  const clamped = Math.min(1, ratio)

  function onTrackLayout(event: LayoutChangeEvent) {
    const next = event.nativeEvent.layout.width
    setTrackWidth((prev) => (prev === next ? prev : next))
  }

  return (
    <>
      <View pointerEvents="none" onLayout={onTrackLayout} style={styles.track} />
      {trackWidth > 0 ? (
        <View
          pointerEvents="none"
          style={[styles.fill, { width: trackWidth * clamped, backgroundColor: color }]}
        />
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  track: { ...StyleSheet.absoluteFill },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
})
