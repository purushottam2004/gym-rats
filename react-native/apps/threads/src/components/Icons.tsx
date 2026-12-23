import { Pressable, StyleSheet } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'

type IconProps = {
  color: string
  size?: number
}

const stroke = (color: string) => ({
  stroke: color,
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
})

function Glyph({ size = 22, children }: { size?: number; children: React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {children}
    </Svg>
  )
}

export function PencilIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5ZM14.5 5.5l3 3" {...stroke(color)} />
    </Glyph>
  )
}

export function TrashIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Path d="M4 6.5h16M9 6.5V4h6v2.5M6 6.5 7 20h10l1-13.5M10 10.5v5.5M14 10.5v5.5" {...stroke(color)} />
    </Glyph>
  )
}

export function ArchiveIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Rect x={3} y={4} width={18} height={4.5} rx={1} {...stroke(color)} />
      <Path d="M5 8.5V20h14V8.5M10 12.5h4" {...stroke(color)} />
    </Glyph>
  )
}

/** Archive box with an arrow out: brings an archived role back. */
export function RestoreIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Rect x={3} y={4} width={18} height={4.5} rx={1} {...stroke(color)} />
      <Path d="M5 8.5V20h14V8.5M12 17v-5.5M9.5 14l2.5-2.5 2.5 2.5" {...stroke(color)} />
    </Glyph>
  )
}

export function ClockIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Circle cx={12} cy={12} r={8.5} {...stroke(color)} />
      <Path d="M12 7.5V12l3 2" {...stroke(color)} />
    </Glyph>
  )
}

export function BookIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Path
        d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5ZM12 6.5V20"
        {...stroke(color)}
      />
    </Glyph>
  )
}

export function CheckIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Path d="m5 12.5 4.5 4.5L19 7.5" {...stroke(color)} strokeWidth={2.5} />
    </Glyph>
  )
}

export function PlusIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Path d="M12 5v14M5 12h14" {...stroke(color)} strokeWidth={2.25} />
    </Glyph>
  )
}

export function UndoIcon({ color, size }: IconProps) {
  return (
    <Glyph size={size}>
      <Path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" {...stroke(color)} strokeWidth={2.5} />
    </Glyph>
  )
}

/** Icon-only control for a screen header. */
export function HeaderIconButton({
  label,
  onPress,
  children,
}: {
  label: string
  onPress: () => void
  children: React.ReactNode
}) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" hitSlop={6} onPress={onPress} style={styles.hit}>
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  hit: { width: 36, height: 32, alignItems: 'center', justifyContent: 'center' },
})
