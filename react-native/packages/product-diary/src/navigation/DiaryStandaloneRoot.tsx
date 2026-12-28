import { AuthProvider } from '@rn/auth'
import { ThemeProvider } from '../theme/ThemeProvider'
import { DiaryNavigation } from './DiaryNavigation'

/** Standalone Diary app root (apps/diary). */
export default function DiaryStandaloneRoot() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <DiaryNavigation embedded={false} />
      </AuthProvider>
    </ThemeProvider>
  )
}