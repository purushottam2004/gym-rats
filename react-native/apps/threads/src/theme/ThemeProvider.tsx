import 'expo-sqlite/localStorage/install'
import { StatusBar } from 'expo-status-bar'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'
import {
  loadAppearancePreference,
  saveAppearancePreference,
  type AppearancePreference,
} from './appearancePreference'
import { colorsForScheme, type ResolvedScheme, type ThreadsColors } from './colors'

type ThemeContextValue = {
  preference: AppearancePreference
  setPreference: (preference: AppearancePreference) => void
  resolved: ResolvedScheme
  colors: ThreadsColors
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme()
  const [preference, setPreferenceState] = useState<AppearancePreference>(() => loadAppearancePreference())
  const resolved: ResolvedScheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference
  const colors = useMemo(() => colorsForScheme(resolved), [resolved])

  const setPreference = useCallback((next: AppearancePreference) => {
    setPreferenceState(next)
    saveAppearancePreference(next)
  }, [])

  const value = useMemo(
    () => ({ preference, setPreference, resolved, colors }),
    [preference, setPreference, resolved, colors],
  )

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used within ThemeProvider')
  return value
}
