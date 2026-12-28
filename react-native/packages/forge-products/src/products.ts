export type ForgeProductId = 'echo' | 'threads' | 'assets' | 'diary'

export type ForgeProduct = {
  id: ForgeProductId
  title: string
  subtitle: string
}

/** Catalog of standalone apps Forge can host in one binary (routes mount from @rn/product-* later). */
export const FORGE_PRODUCTS: readonly ForgeProduct[] = [
  { id: 'echo', title: 'Echo', subtitle: 'Habits, diet, and training' },
  { id: 'threads', title: 'Threads', subtitle: 'Groups, events, and calendar' },
  { id: 'assets', title: 'Assets', subtitle: 'Accounts and transactions' },
  { id: 'diary', title: 'Diary', subtitle: 'Notes and workspaces' },
] as const

export function getForgeProduct(id: string): ForgeProduct | undefined {
  return FORGE_PRODUCTS.find((p) => p.id === id)
}

export function isForgeProductId(id: string): id is ForgeProductId {
  return FORGE_PRODUCTS.some((p) => p.id === id)
}