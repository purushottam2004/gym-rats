import Svg, { Circle, Path, Rect } from 'react-native-svg'

type IconProps = {
  color: string
  size: number
}

/** Four-core chip: several pieces of work in one place. */
export function ThreadsTabIcon({ color, size }: IconProps) {
  const pins = []
  const count = 5
  const start = 34
  const end = 66
  const step = (end - start) / count
  const thickness = 3.2
  const length = 7
  for (let index = 0; index < count; index += 1) {
    const center = start + step * (index + 0.5)
    pins.push(
      <Rect
        key={`t${index}`}
        x={center - thickness / 2}
        y={21}
        width={thickness}
        height={length}
        rx={thickness / 2}
        fill={color}
      />,
      <Rect
        key={`b${index}`}
        x={center - thickness / 2}
        y={72}
        width={thickness}
        height={length}
        rx={thickness / 2}
        fill={color}
      />,
      <Rect
        key={`l${index}`}
        x={21}
        y={center - thickness / 2}
        width={length}
        height={thickness}
        rx={thickness / 2}
        fill={color}
      />,
      <Rect
        key={`r${index}`}
        x={72}
        y={center - thickness / 2}
        width={length}
        height={thickness}
        rx={thickness / 2}
        fill={color}
      />,
    )
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      {pins}
      <Rect x={28} y={28} width={44} height={44} rx={6} stroke={color} strokeWidth={4.5} />
      <Rect x={35} y={35} width={12} height={12} rx={2.5} stroke={color} strokeWidth={3.2} />
      <Rect x={53} y={35} width={12} height={12} rx={2.5} stroke={color} strokeWidth={3.2} />
      <Rect x={35} y={53} width={12} height={12} rx={2.5} stroke={color} strokeWidth={3.2} />
      <Rect x={53} y={53} width={12} height={12} rx={2.5} stroke={color} strokeWidth={3.2} />
    </Svg>
  )
}

/** Person wearing a mortarboard. */
export function RolesTabIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2.2 20.6 6 12 9.7 3.4 6 12 2.2Z" fill={color} />
      <Path d="M18.4 7.1v2.4" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
      <Circle cx="12" cy="14" r="2.15" fill={color} />
      <Path
        d="M6.6 21.2c.8-2.7 2.8-4 5.4-4s4.6 1.3 5.4 4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  )
}

/** Month page with binder rings. */
export function CalendarTabIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3.5} y={5} width={17} height={15.5} rx={2.5} stroke={color} strokeWidth={1.8} />
      <Path d="M3.5 10h17M8 3v4M16 3v4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Rect x={7} y={13} width={4} height={4} rx={1} fill={color} />
    </Svg>
  )
}

/** Sun: what needs attention today. */
export function TodayTabIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="4.2" stroke={color} strokeWidth={1.8} />
      <Path
        d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  )
}
