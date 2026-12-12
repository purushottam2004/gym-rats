import Svg, { Circle, Path } from 'react-native-svg'

type IconProps = {
  color: string
  size: number
}

/** One flow splitting into parallel lanes. */
export function ThreadsTabIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 12h5.2M9.2 12V6.2H19M9.2 12H20M9.2 12v5.8H19"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M16.6 4.4 19.4 6.2 16.6 8M17.6 10.2 20.4 12 17.6 13.8M16.6 16.4 19.4 18.2 16.6 20"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
