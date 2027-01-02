import { ThemeProvider } from '../theme/ThemeProvider'
import { AssetsShell } from './AssetsShell'

/** Assets mounted inside Forge; the host supplies AuthProvider. */
export default function AssetsEmbeddedRoot() {
  return (
    <ThemeProvider>
      <AssetsShell embedded />
    </ThemeProvider>
  )
}
