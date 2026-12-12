export type ResolvedScheme = 'light' | 'dark'

export type ThreadsColors = {
  page: string
  ink: string
  muted: string
  label: string
  line: string
  lineStrong: string
  card: string
  danger: string
  switchOff: string
  switchOn: string
  button: string
  buttonText: string
  completeBg: string
  completeBorder: string
  completeText: string
  selected: string
}

export const lightColors: ThreadsColors = {
  page: '#f7f4ef',
  ink: '#1c1917',
  muted: '#6b645c',
  label: '#44403c',
  line: '#e7e0d6',
  lineStrong: '#d6d3d1',
  card: '#ffffff',
  danger: '#b42318',
  switchOff: '#D1D1D6',
  switchOn: '#34C759',
  button: '#1c1917',
  buttonText: '#ffffff',
  completeBg: '#bbf7d0',
  completeBorder: '#4ade80',
  completeText: '#15803d',
  selected: '#efeae3',
}

export const darkColors: ThreadsColors = {
  page: '#1c1917',
  ink: '#fafaf9',
  muted: '#a8a29e',
  label: '#e7e5e4',
  line: '#44403c',
  lineStrong: '#57534e',
  card: '#292524',
  danger: '#f87171',
  switchOff: '#57534e',
  switchOn: '#34C759',
  button: '#fafaf9',
  buttonText: '#1c1917',
  completeBg: '#166534',
  completeBorder: '#22c55e',
  completeText: '#86efac',
  selected: '#44403c',
}

export function colorsForScheme(scheme: ResolvedScheme): ThreadsColors {
  return scheme === 'dark' ? darkColors : lightColors
}
