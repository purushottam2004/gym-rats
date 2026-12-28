import { ThemeProvider } from '../theme/ThemeProvider'
import { DiaryNavigation } from './DiaryNavigation'

/** Diary product mounted inside Forge; host supplies AuthProvider. */
export default function DiaryEmbeddedRoot() {
  return (
    <ThemeProvider>
      <DiaryNavigation embedded />
    </ThemeProvider>
  )
}