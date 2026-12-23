export type ResolvedScheme = 'light' | 'dark'

export type AppColors = {
  page: string
  ink: string
  muted: string
  label: string
  line: string
  lineStrong: string
  card: string
  danger: string
  gain: string
  button: string
  buttonText: string
  selected: string
}

export const lightColors: AppColors = {
  page: '#f7f4ef',
  ink: '#1c1917',
  muted: '#6b645c',
  label: '#44403c',
  line: '#e7e0d6',
  lineStrong: '#d6d3d1',
  card: '#ffffff',
  danger: '#b42318',
  gain: '#15803d',
  button: '#1c1917',
  buttonText: '#ffffff',
  selected: '#efeae3',
}

export const darkColors: AppColors = {
  page: '#1c1917',
  ink: '#fafaf9',
  muted: '#a8a29e',
  label: '#e7e5e4',
  line: '#44403c',
  lineStrong: '#57534e',
  card: '#292524',
  danger: '#f87171',
  gain: '#86efac',
  button: '#fafaf9',
  buttonText: '#1c1917',
  selected: '#44403c',
}

export function colorsForScheme(scheme: ResolvedScheme): AppColors {
  return scheme === 'dark' ? darkColors : lightColors
}
