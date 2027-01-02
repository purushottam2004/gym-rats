import { useAuth } from '../auth/AuthProvider'
import { FeatureUpdatesProvider } from '../auth/FeatureUpdatesProvider'
import { FeatureUpdateNotifier } from '../components/FeatureUpdateNotifier'
import { NutrientReminderNotifier } from '../components/NutrientReminderNotifier'
import { useSyncPendingSets } from '../lib/useSyncPendingSets'
import { ThemeProvider } from '../theme/ThemeProvider'
import { EchoStack } from './EchoStack'

function Echo() {
  const { session } = useAuth()
  useSyncPendingSets(session?.user.id)
  return <EchoStack embedded />
}

/** Echo mounted inside Forge; the host supplies AuthProvider. */
export default function EchoEmbeddedRoot() {
  return (
    <ThemeProvider>
      <FeatureUpdatesProvider>
        <FeatureUpdateNotifier />
        <NutrientReminderNotifier />
        <Echo />
      </FeatureUpdatesProvider>
    </ThemeProvider>
  )
}
