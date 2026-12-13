export type ChromeScheme = 'light' | 'dark'

/** Tokens for the shared settings chrome. Same values as Echo's profile rows. */
export type ChromeColors = {
  surface: string
  borderSubtle: string
  text: string
  textLabel: string
  textMuted: string
  accent: string
  accentText: string
  rowSelected: string
  rowPressed: string
  rowSelectedPressed: string
}

export const lightChrome: ChromeColors = {
  surface: '#ffffff',
  borderSubtle: '#f0eeeb',
  text: '#1c1917',
  textLabel: '#374151',
  textMuted: '#78716c',
  accent: '#c2410c',
  accentText: '#9a3412',
  rowSelected: '#fff7ed',
  rowPressed: '#fafaf9',
  rowSelectedPressed: '#ffedd5',
}

export const darkChrome: ChromeColors = {
  surface: '#292524',
  borderSubtle: '#3f3f46',
  text: '#fafaf9',
  textLabel: '#e7e5e4',
  textMuted: '#a8a29e',
  accent: '#fb923c',
  accentText: '#fdba74',
  rowSelected: '#431407',
  rowPressed: '#44403c',
  rowSelectedPressed: '#7c2d12',
}

export function chromeColors(scheme: ChromeScheme): ChromeColors {
  return scheme === 'dark' ? darkChrome : lightChrome
}

export const APPEARANCE_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const

export type AppearanceValue = (typeof APPEARANCE_OPTIONS)[number]['value']

export type AccountRow = {
  key: string
  label: string
  trail?: string
  onPress: () => void
}

export type AccountSwitch = {
  key: string
  label: string
  value: boolean
  onValueChange: (next: boolean) => void
}
