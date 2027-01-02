import { ThemeProvider } from '../theme/ThemeProvider'
import { ThreadsShell } from './ThreadsShell'

/** Threads mounted inside Forge; the host supplies AuthProvider. */
export default function ThreadsEmbeddedRoot() {
  return (
    <ThemeProvider>
      <ThreadsShell embedded />
    </ThemeProvider>
  )
}
