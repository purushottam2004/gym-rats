import { createContext, useContext } from 'react'

/** Set by a host that holds several apps (Forge). A standalone app leaves it empty. */
export type HostedApp = { openAllApps: () => void }

const HostedAppContext = createContext<HostedApp | null>(null)

export const HostedAppProvider = HostedAppContext.Provider

export function useHostedApp(): HostedApp | null {
  return useContext(HostedAppContext)
}
